"""Module 14 API tests: Automations, Spending Limits, Usage Analytics, Branding & Prefs."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_chat_service, get_db_session
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Conversation, KnowledgeBase, Message, Organization, User, UserGroup
from app.main import app
from app.services.chat import ChatService
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.config_service import LLMProviderConfigService
from app.services.llm.gateway import LLMGateway
from app.services.rag import PgVectorSearchService, RetrievalService
from app.services.rag.orchestrator import RAGOrchestrator


class _StubGateway(LLMGateway):
    async def complete(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        return LLMResponse(
            content="Daily digest completed cleanly.",
            provider="ollama",
            model="stub-model",
            usage={"prompt_tokens": 120, "completion_tokens": 40, "total_tokens": 160},
        )


def _admin_headers(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


def test_module14_automations_usage_limits_branding_and_prefs(
    db_session: Session, monkeypatch
) -> None:
    """Verify Automations, Spending Limits enforcement, Usage Analytics, Branding & Prefs."""
    org = Organization(name="Module 14 Org", slug="m14-org")
    db_session.add(org)
    db_session.flush()

    user = User(
        organization_id=org.id,
        email="ops@m14.test",
        full_name="Ops Admin",
        hashed_password="x",
    )
    grp = UserGroup(organization_id=org.id, name="Engineering", description="R&D")
    kb = KnowledgeBase(organization_id=org.id, name="Ops KB", description="Ops")
    db_session.add_all([user, grp, kb])
    db_session.flush()

    conv = Conversation(organization_id=org.id, user_id=user.id, title="Seed Usage Chat")
    db_session.add(conv)
    db_session.flush()
    db_session.add(
        Message(
            organization_id=org.id,
            conversation_id=conv.id,
            role="assistant",
            content="Seed usage answer.",
            sequence_number=1,
            feedback="up",
            metadata_json={
                "grounded": False,
                "usage": {"prompt_tokens": 600, "completion_tokens": 400, "total_tokens": 1000},
            },
        )
    )
    db_session.commit()

    embedder = EmbeddingService(
        LocalHashEmbeddingProvider(dimensions=768, model_name="local-hash-v1")
    )
    vec_store = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    retrieval = RetrievalService(embedding_service=embedder, vector_search=vec_store)
    stub_gateway = _StubGateway(default_provider_name="ollama")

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
            settings=Settings(APP_ENV="test"),
        )

    app.dependency_overrides[get_db_session] = _override_db
    app.dependency_overrides[get_chat_service] = _override_chat
    headers = _admin_headers(user)

    try:
        with TestClient(app) as client:
            # 1. Automations CRUD + Run Now
            auto_res = client.post(
                "/api/v1/automations",
                headers=headers,
                json={
                    "name": "Morning Ops Digest",
                    "prompt": "Summarize today's operations priorities",
                    "knowledge_base_ids": [str(kb.id)],
                    "interval_minutes": 1440,
                },
            )
            assert auto_res.status_code == 200
            auto_id = auto_res.json()["data"]["id"]

            run_res = client.post(f"/api/v1/automations/{auto_id}/run", headers=headers)
            assert run_res.status_code == 200
            assert run_res.json()["data"]["last_error"] is None
            assert run_res.json()["data"]["last_status"] == "succeeded"
            assert run_res.json()["data"]["last_conversation_id"] is not None

            # 2. Usage Analytics (Admin & Personal) + CSV export
            usage_res = client.get("/api/v1/admin/usage?days=30", headers=headers)
            assert usage_res.status_code == 200
            assert usage_res.json()["data"]["total_tokens"] >= 1000
            assert usage_res.json()["data"]["thumbs_up"] == 1

            me_usage = client.get("/api/v1/usage/me?days=30", headers=headers)
            assert me_usage.status_code == 200
            assert me_usage.json()["data"]["total_tokens"] >= 1000

            csv_res = client.get("/api/v1/admin/usage/export?days=7", headers=headers)
            assert csv_res.status_code == 200
            assert "date,messages,total_tokens" in csv_res.text

            # 3. Spending Limits + active enforcement on Chat
            lim_put = client.put(
                "/api/v1/admin/spending-limits",
                headers=headers,
                json={
                    "enforce_limits": True,
                    "workspace_pool": {
                        "enabled": True,
                        "limit_usd": 1.0,
                        "token_limit": 500,
                        "period": "monthly",
                    },
                    "per_user_default": {
                        "enabled": False,
                        "limit_usd": 10.0,
                        "token_limit": 50000,
                        "period": "monthly",
                    },
                    "group_limits": [
                        {
                            "group_id": str(grp.id),
                            "group_name": "Engineering",
                            "enabled": True,
                            "limit_usd": 25.0,
                            "token_limit": 250000,
                            "period": "monthly",
                        }
                    ],
                },
            )
            assert lim_put.status_code == 200
            assert lim_put.json()["data"]["enforce_limits"] is True
            assert len(lim_put.json()["data"]["group_limits"]) == 1

            blocked_chat = client.post(
                "/api/v1/chat/completions",
                headers=headers,
                json={"message": "hello", "allow_general_fallback": True},
            )
            assert blocked_chat.status_code == 403

            # 4. Admin Branding + User Preferences
            brand_res = client.patch(
                "/api/v1/admin/branding",
                headers=headers,
                json={
                    "workspace_name": "CUBE Enterprise",
                    "greeting_text": "Ask anything across Engineering!",
                    "accent_preset": "indigo",
                    "logo_badge_text": "CUBE",
                },
            )
            assert brand_res.status_code == 200
            assert brand_res.json()["data"]["workspace_name"] == "CUBE Enterprise"

            pub_res = client.get("/api/v1/workspace-settings/public", headers=headers)
            assert pub_res.status_code == 200
            assert pub_res.json()["data"]["branding"]["accent_preset"] == "indigo"

            pref_res = client.patch(
                "/api/v1/auth/preferences",
                headers=headers,
                json={
                    "theme": "light",
                    "transcript_width": "wide",
                    "default_temperature": 0.4,
                    "custom_instructions": "Be concise and bulleted.",
                },
            )
            assert pref_res.status_code == 200
            assert pref_res.json()["data"]["transcript_width"] == "wide"
            assert pref_res.json()["data"]["custom_instructions"] == "Be concise and bulleted."

            del_auto = client.delete(f"/api/v1/automations/{auto_id}", headers=headers)
            assert del_auto.status_code == 200
    finally:
        app.dependency_overrides.clear()
