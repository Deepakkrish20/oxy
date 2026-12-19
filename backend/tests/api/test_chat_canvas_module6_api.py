"""API tests for Module 6 chat canvas features: edit, branching, run_steps, skills, compact."""

from collections.abc import AsyncIterator

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_llm_gateway
from app.core.security import create_access_token
from app.db.models import Organization, User
from app.main import app
from app.services.llm.base import ChatMessage, LLMProviderInterface, LLMResponse
from app.services.llm.gateway import LLMGateway
from app.services.llm.registry import LLMProviderRegistry


class _SequentialProvider(LLMProviderInterface):
    provider_name = "mock"
    default_model = "mock-cube-v1"

    def __init__(self) -> None:
        self.calls: list[list[ChatMessage]] = []

    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        self.calls.append(list(messages))
        idx = len(self.calls)
        return LLMResponse(
            content=f"Answer version {idx}",
            model=model or self.default_model,
            provider=self.provider_name,
        )

    async def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        self.calls.append(list(messages))
        idx = len(self.calls)
        yield f"Streamed version {idx}"

    async def check_health(self) -> dict:
        return {"status": "healthy"}


class _StubGateway(LLMGateway):
    def __init__(self) -> None:
        self.provider = _SequentialProvider()
        registry = LLMProviderRegistry()
        registry.register(self.provider)
        super().__init__(registry=registry, default_provider_name="mock")


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


def test_edit_branch_switch_skills_run_steps_and_compaction(db_session: Session) -> None:
    """Verify branching on edit/regenerate, branch activation, slash skills, and compaction."""
    org = Organization(name="Canvas Org", slug="canvas-org")
    db_session.add(org)
    db_session.flush()

    alice = User(
        organization_id=org.id,
        email="alice@canvas.local",
        full_name="Alice",
        hashed_password="h",
    )
    db_session.add(alice)
    db_session.commit()

    gateway = _StubGateway()
    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: gateway

    try:
        client = TestClient(app)
        headers = _auth_header(alice)

        # 1. Built-in skills catalog
        skills_res = client.get("/api/v1/chat/skills", headers=headers)
        assert skills_res.status_code == 200
        slugs = [item["slug"] for item in skills_res.json()["data"]]
        assert "summarize" in slugs

        # 2. First turn with slash skill, reasoning_effort, and paste attachment
        turn1 = client.post(
            "/api/v1/chat/completions",
            headers=headers,
            json={
                "message": "Summarize this note",
                "skill_slug": "summarize",
                "reasoning_effort": "high",
                "attachments": [{"title": "Release Memo", "content": "Launch is Friday."}],
                "allow_general_fallback": True,
            },
        )
        assert turn1.status_code == 200, turn1.text
        body1 = turn1.json()["data"]
        conv_id = body1["conversation_id"]
        assert body1["content"] == "Answer version 1"
        assert len(body1["metadata"]["run_steps"]) >= 3

        joined_sys = "\n".join(m.content for m in gateway.provider.calls[0] if m.role == "system")
        assert "Executive Summary" in joined_sys
        assert "Launch is Friday." in joined_sys

        # Fetch active messages -> [user_v1, assistant_v1]
        msgs1 = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages", headers=headers
        ).json()["data"]["items"]
        assert len(msgs1) == 2
        user_v1_id = msgs1[0]["id"]
        asst_v1_id = msgs1[1]["id"]

        # 3. Regenerate assistant reply -> assistant_v2 is active (2/2), user_v1 stays 1/1
        regen = client.post(
            f"/api/v1/chat/conversations/{conv_id}/regenerate",
            headers=headers,
            json={"allow_general_fallback": True},
        )
        assert regen.status_code == 200
        regen_msg = regen.json()["data"]
        assert regen_msg["content"] == "Answer version 2"
        assert regen_msg["version_index"] == 2
        assert regen_msg["version_count"] == 2

        # 4. Switch back to assistant_v1 -> active branch becomes 1/2
        sw = client.post(
            f"/api/v1/chat/conversations/{conv_id}/branches/{asst_v1_id}/activate",
            headers=headers,
        )
        assert sw.status_code == 200
        sw_items = sw.json()["data"]
        assert sw_items[1]["id"] == asst_v1_id
        assert sw_items[1]["version_index"] == 1
        assert sw_items[1]["version_count"] == 2

        # 5. Edit user_v1 -> creates user_v2 branch (version 2/2) + fresh Answer version 3
        edit_res = client.post(
            f"/api/v1/chat/conversations/{conv_id}/messages/{user_v1_id}/edit",
            headers=headers,
            json={"content": "Summarize updated memo", "allow_general_fallback": True},
        )
        assert edit_res.status_code == 200, edit_res.text
        msgs_after_edit = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages", headers=headers
        ).json()["data"]["items"]
        assert len(msgs_after_edit) == 2
        assert msgs_after_edit[0]["content"] == "Summarize updated memo"
        assert msgs_after_edit[0]["version_index"] == 2
        assert msgs_after_edit[0]["version_count"] == 2
        assert msgs_after_edit[1]["content"] == "Answer version 3"

        # 6. Add a second turn so there are 4 active messages, then compact conversation
        turn2 = client.post(
            "/api/v1/chat/completions",
            headers=headers,
            json={
                "conversation_id": conv_id,
                "message": "Next question",
                "allow_general_fallback": True,
            },
        )
        assert turn2.status_code == 200

        compact_res = client.post(
            f"/api/v1/chat/conversations/{conv_id}/compact",
            headers=headers,
        )
        assert compact_res.status_code == 200
        compact_data = compact_res.json()["data"]
        assert compact_data["compacted_messages"] == 2
        assert compact_data["summary"]

        msgs_compacted = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages", headers=headers
        ).json()["data"]["items"]
        assert msgs_compacted[0]["role"] == "system"
        assert msgs_compacted[0]["metadata"]["is_compaction"] is True
        assert len(msgs_compacted) == 3
    finally:
        app.dependency_overrides.clear()
