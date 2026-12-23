"""API tests for composer Actions: Web Search, Code Interpreter, Image Gen & Integrations."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_chat_service, get_db_session
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import ActionIntegration, Organization, User
from app.main import app
from app.services.chat import ChatService
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.config_service import LLMProviderConfigService
from app.services.llm.gateway import LLMGateway
from app.services.rag import PgVectorSearchService, RetrievalService
from app.services.rag.orchestrator import RAGOrchestrator
from app.services.rag.web_search_service import WebSearchHit, WebSearchService


class _ActionStubGateway(LLMGateway):
    def __init__(self, default_provider_name: str = "ollama") -> None:
        super().__init__(default_provider_name=default_provider_name)
        self.tool_turn = 0

    async def complete(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        sys_prompt = messages[0].content if messages else ""
        if any("Tool `python_sandbox` output" in m.content for m in messages):
            tool_msg = next(
                m.content for m in messages if "Tool `python_sandbox` output" in m.content
            )
            assert "42" in tool_msg
            return LLMResponse(
                content="The Python calculation returned 42.",
                provider="ollama",
                model="stub",
                usage={"prompt_tokens": 30, "completion_tokens": 10, "total_tokens": 40},
            )
        if "python_sandbox" in sys_prompt:
            assert "integration_salesforce_crm" in sys_prompt
            call_json = '{"tool": "python_sandbox", "arguments": {"code": "print(6 * 7)"}}'
            return LLMResponse(
                content=f"<tool_call>{call_json}</tool_call>",
                provider="ollama",
                model="stub",
                usage={"prompt_tokens": 20, "completion_tokens": 15, "total_tokens": 35},
            )
        return LLMResponse(
            content="Live web search summary based on [Web Source 1].",
            provider="ollama",
            model="stub",
            usage={"prompt_tokens": 25, "completion_tokens": 12, "total_tokens": 37},
        )


def test_composer_actions_web_code_image_and_integrations(
    db_session: Session, monkeypatch
) -> None:
    """Verify Image Gen, Web Search citations, Code Interpreter & Integration tools."""
    org = Organization(name="Actions Org", slug="actions-org")
    db_session.add(org)
    db_session.flush()

    user = User(
        organization_id=org.id,
        email="admin@actions.test",
        full_name="Actions Admin",
        hashed_password="x",
    )
    crm = ActionIntegration(
        organization_id=org.id,
        created_by_user_id=None,
        name="Salesforce CRM",
        kind="openapi",
        description="Query enterprise accounts",
        endpoint_url="https://api.example-crm.test",
        auth_type="none",
        is_public=True,
        is_enabled=True,
    )
    db_session.add_all([user, crm])
    db_session.commit()

    async def _fake_web_search(self, *, organization_id, query: str, max_results: int = 5):
        return [
            WebSearchHit(
                title="Enterprise AI Standards",
                url="https://example.org/ai-standards",
                snippet="Guidelines for production RAG and tool orchestration.",
            )
        ]

    monkeypatch.setattr(WebSearchService, "search", _fake_web_search)

    embedder = EmbeddingService(
        LocalHashEmbeddingProvider(dimensions=768, model_name="local-hash-v1")
    )
    vec_store = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    retrieval = RetrievalService(embedding_service=embedder, vector_search=vec_store)
    gateway = _ActionStubGateway(default_provider_name="ollama")

    monkeypatch.setattr(
        LLMProviderConfigService,
        "build_gateway_for_organization",
        lambda self, org_id, base_gateway=None: gateway,
    )

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_chat_service] = lambda: ChatService(
        db=db_session,
        rag_orchestrator=RAGOrchestrator(retrieval_service=retrieval, llm_gateway=gateway),
        settings=Settings(APP_ENV="test"),
    )

    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(org.id), "role": "admin"},
    )
    headers = {"Authorization": f"Bearer {token}"}

    try:
        with TestClient(app) as client:
            # 1. Image Generation Admin Config + Chat image output
            pub_before = client.get("/api/v1/workspace-settings/public", headers=headers)
            assert pub_before.status_code == 200
            assert pub_before.json()["data"]["image_generation_enabled"] is False

            img_patch = client.patch(
                "/api/v1/admin/image-generation",
                headers=headers,
                json={"enabled": True, "provider": "pollinations", "default_size": "1024x1024"},
            )
            assert img_patch.status_code == 200
            assert img_patch.json()["data"]["enabled"] is True

            pub_after = client.get("/api/v1/workspace-settings/public", headers=headers)
            assert pub_after.json()["data"]["image_generation_enabled"] is True

            img_chat = client.post(
                "/api/v1/chat/completions",
                headers=headers,
                json={
                    "message": "Modern obsidian workspace architecture",
                    "image_generation_enabled": True,
                },
            )
            assert img_chat.status_code == 200
            assert "https://image.pollinations.ai/prompt/" in img_chat.json()["data"]["content"]

            # 2. Web Search enabled directly from composer
            web_chat = client.post(
                "/api/v1/chat/completions",
                headers=headers,
                json={
                    "message": "latest enterprise AI standards",
                    "internal_search_enabled": False,
                    "web_search_enabled": True,
                },
            )
            assert web_chat.status_code == 200
            web_data = web_chat.json()["data"]
            assert web_data["grounded"] is True
            assert web_data["citations"][0]["source_type"] == "web"
            assert web_data["citations"][0]["source_url"] == "https://example.org/ai-standards"

            # 3. Code Interpreter toggled directly without selecting an agent
            code_chat = client.post(
                "/api/v1/chat/completions",
                headers=headers,
                json={
                    "message": "Calculate 6 * 7 in Python",
                    "internal_search_enabled": False,
                    "code_interpreter_enabled": True,
                    "integration_ids": [str(crm.id)],
                },
            )
            assert code_chat.status_code == 200
            code_data = code_chat.json()["data"]
            assert "42" in code_data["content"]
            assert code_data["metadata"]["tool_calls"][0]["tool"] == "python_sandbox"
    finally:
        app.dependency_overrides.clear()
