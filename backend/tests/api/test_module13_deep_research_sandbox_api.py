"""Module 13 API tests: Deep Research orchestrator, Python sandbox, and Artifacts."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_chat_service, get_db_session
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Conversation, Document, KnowledgeBase, Message, Organization, User
from app.main import app
from app.schemas.rag import DocumentChunkDTO
from app.services.chat import ChatService
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.gateway import LLMGateway
from app.services.rag import ChunkIngestionService, PgVectorSearchService, RetrievalService
from app.services.rag.orchestrator import RAGOrchestrator


class _StubGateway(LLMGateway):
    """Deterministic stub gateway simulating research planning and synthesis."""

    async def complete(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        system = messages[0].content if messages else ""
        if "research planner" in system.lower():
            return LLMResponse(
                content=(
                    "1. Inspect remote work policy rules and eligibility\n"
                    "2. Check stipend and IT equipment allowance"
                ),
                provider="ollama",
                model="stub-research",
            )
        return LLMResponse(
            content=(
                "## Findings\nEmployees can work remotely up to 3 days per week [Source 1].\n\n"
                "```python\nweekly_remote_days = 3\nprint(weekly_remote_days)\n```"
            ),
            provider="ollama",
            model="stub-research",
        )


def _admin_headers(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


async def test_module13_sandbox_deep_research_and_artifacts(
    db_session: Session, monkeypatch
) -> None:
    """Verify Python sandbox guardrails, Deep Research reports, and artifact inspection."""
    org = Organization(name="Module 13 Org", slug="m13-org")
    db_session.add(org)
    db_session.flush()

    user = User(
        organization_id=org.id,
        email="researcher@m13.test",
        full_name="Lead Researcher",
        hashed_password="x",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Policies", description="Company policies")
    db_session.add_all([user, kb])
    db_session.flush()

    doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Remote Handbook.pdf",
        storage_key="m13/remote.pdf",
        content_type="application/pdf",
        status="indexed",
        chunk_count=1,
    )
    db_session.add(doc)
    db_session.flush()

    provider = LocalHashEmbeddingProvider(dimensions=768, model_name="local-hash-v1")
    embedder = EmbeddingService(provider)
    vec_store = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    await ChunkIngestionService(embedder, vec_store).ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc.id,
                organization_id=org.id,
                knowledge_base_id=kb.id,
                chunk_index=0,
                content=(
                    "Remote work policy allows employees to work remotely up to 3 days per week "
                    "and provides a $1000 home office stipend."
                ),
                metadata={},
            )
        ]
    )

    conv = Conversation(organization_id=org.id, user_id=user.id, title="Artifact Chat")
    db_session.add(conv)
    db_session.flush()
    art_msg = Message(
        organization_id=org.id,
        conversation_id=conv.id,
        role="assistant",
        content=(
            "Here is the visualization:\n\n"
            "```html\n<div class='card'>\n  <h3>Hello CUBE</h3>\n</div>\n```"
        ),
        sequence_number=1,
        metadata_json={"grounded": False},
    )
    db_session.add(art_msg)
    db_session.commit()

    retrieval = RetrievalService(embedding_service=embedder, vector_search=vec_store)
    stub_gateway = _StubGateway(default_provider_name="ollama")
    from app.services.llm.config_service import LLMProviderConfigService

    monkeypatch.setattr(
        LLMProviderConfigService,
        "build_gateway_for_organization",
        lambda self, org_id, base_gateway=None: stub_gateway,
    )

    def _override_db():
        yield db_session

    def _override_chat():
        rag = RAGOrchestrator(retrieval_service=retrieval, llm_gateway=stub_gateway)
        return ChatService(
            db=db_session,
            rag_orchestrator=rag,
            settings=Settings(APP_ENV="test", RAG_MIN_SIMILARITY_SCORE=0.05),
        )

    app.dependency_overrides[get_db_session] = _override_db
    app.dependency_overrides[get_chat_service] = _override_chat
    headers = _admin_headers(user)

    try:
        with TestClient(app) as client:
            # 1. Python Sandbox safe execution & blocked import enforcement
            exec_ok = client.post(
                "/api/v1/research/execute-code",
                headers=headers,
                json={"code": "import math\nprint(round(math.sqrt(144)))"},
            )
            assert exec_ok.status_code == 200
            assert exec_ok.json()["data"]["success"] is True
            assert exec_ok.json()["data"]["stdout"] == "12"

            exec_blocked = client.post(
                "/api/v1/research/execute-code",
                headers=headers,
                json={"code": "import subprocess\nsubprocess.run(['whoami'])"},
            )
            assert exec_blocked.status_code == 200
            assert exec_blocked.json()["data"]["success"] is False
            assert "blocked" in (exec_blocked.json()["data"]["blocked_reason"] or "").lower()

            # 2. Admin Sandbox Status endpoint
            sb_status = client.get("/api/v1/admin/sandbox-status", headers=headers)
            assert sb_status.status_code == 200
            assert sb_status.json()["data"]["enabled"] is True
            assert "subprocess" in sb_status.json()["data"]["blocked_modules"]

            # 3. Chat with deep_research=True runs orchestrator & returns plan + subagents
            chat_res = client.post(
                "/api/v1/chat/completions",
                headers=headers,
                json={
                    "message": "Analyze remote work policy and home office stipend",
                    "knowledge_base_ids": [str(kb.id)],
                    "deep_research": True,
                    "stream": False,
                },
            )
            assert chat_res.status_code == 200
            chat_data = chat_res.json()["data"]
            assert chat_data["metadata"].get("deep_research") is True
            assert chat_data["metadata"].get("research_plan")
            assert len(chat_data["metadata"].get("subagents") or []) >= 2

            # 4. Artifact Viewer resolver endpoint
            art_res = client.get(f"/api/v1/research/artifacts/{art_msg.id}/1", headers=headers)
            assert art_res.status_code == 200
            assert art_res.json()["data"]["language"] == "html"
            assert "Hello CUBE" in art_res.json()["data"]["code"]
    finally:
        app.dependency_overrides.clear()
