"""API tests for Category 1 Chat UX: pin/rename/archive/search, feedback, and regenerate."""

import json
import uuid

import httpx
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_llm_gateway
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Document, KnowledgeBase, Organization, User
from app.main import app
from app.schemas.rag import DocumentChunkDTO
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.rag import ChunkIngestionService, PgVectorSearchService


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


def _seed_ux_fixtures(db_session: Session) -> dict[str, object]:
    org = Organization(name="UX Corp", slug=f"ux-{uuid.uuid4().hex[:6]}")
    other_org = Organization(name="Other Corp", slug=f"other-{uuid.uuid4().hex[:6]}")
    db_session.add_all([org, other_org])
    db_session.flush()

    alice = User(
        organization_id=org.id,
        email="alice.ux@example.com",
        full_name="Alice UX",
        hashed_password="h",
    )
    bob = User(
        organization_id=org.id,
        email="bob.ux@example.com",
        full_name="Bob UX",
        hashed_password="h",
    )
    eve = User(
        organization_id=other_org.id,
        email="eve.ux@example.com",
        full_name="Eve UX",
        hashed_password="h",
    )
    kb = KnowledgeBase(organization_id=org.id, name="UX Policy KB")
    db_session.add_all([alice, bob, eve, kb])
    db_session.flush()

    doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="travel_policy.pdf",
        storage_key=f"{org.id}/travel_policy.pdf",
        content_type="application/pdf",
    )
    db_session.add(doc)
    db_session.commit()
    return {"alice": alice, "bob": bob, "eve": eve, "doc": doc}


async def _ingest_travel_chunk(db_session: Session, doc: Document) -> None:
    emb_service = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=768),
        expected_dimensions=768,
    )
    vec_store = PgVectorSearchService(
        db=db_session,
        dimensions=768,
        expected_model="local-hash-v1",
    )
    ingestion = ChunkIngestionService(emb_service, vec_store)
    await ingestion.ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc.id,
                organization_id=doc.organization_id,
                knowledge_base_id=doc.knowledge_base_id,
                chunk_index=0,
                content="Meals during client travel are reimbursed up to 75 USD per day.",
                metadata={"source": "travel_policy.pdf", "page": 1},
            )
        ]
    )
    db_session.commit()


def _counting_gateway(counter: dict[str, int]) -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        counter["calls"] += 1
        call_num = counter["calls"]
        payload = json.loads(request.content.decode())
        if payload.get("stream"):
            ndjson = (
                json.dumps({"message": {"content": f"Regenerated #{call_num} "}})
                + "\n"
                + json.dumps({"message": {"content": "stream answer [Source 1]."}})
                + "\n"
            )
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "message": {"content": f"Answer #{call_num}: Up to 75 USD daily [Source 1]."},
                "prompt_eval_count": 14,
                "eval_count": 9,
            },
        )

    settings = Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
        OPTIONAL_AI_PROVIDER="ollama",
    )
    gateway = LLMGateway(settings=settings)
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))
    return gateway


async def test_conversation_pin_rename_archive_and_search(db_session: Session) -> None:
    fixtures = _seed_ux_fixtures(db_session)
    alice: User = fixtures["alice"]  # type: ignore[assignment]
    bob: User = fixtures["bob"]  # type: ignore[assignment]
    eve: User = fixtures["eve"]  # type: ignore[assignment]
    doc: Document = fixtures["doc"]  # type: ignore[assignment]
    await _ingest_travel_chunk(db_session, doc)

    counter = {"calls": 0}
    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: _counting_gateway(counter)
    try:
        client = TestClient(app)
        headers_alice = _auth_header(alice)
        headers_bob = _auth_header(bob)
        headers_eve = _auth_header(eve)

        c1 = client.post(
            "/api/v1/chat/completions",
            headers=headers_alice,
            json={"message": "Travel meal allowance question"},
        ).json()["data"]["conversation_id"]
        c2 = client.post(
            "/api/v1/chat/completions",
            headers=headers_alice,
            json={"message": "Budget approval summary"},
        ).json()["data"]["conversation_id"]

        # Rename & pin older conversation c1 so it rises to the top
        patch_resp = client.patch(
            f"/api/v1/chat/conversations/{c1}",
            headers=headers_alice,
            json={"title": "Quarterly Travel Rules", "is_pinned": True},
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["data"]["title"] == "Quarterly Travel Rules"
        assert patch_resp.json()["data"]["is_pinned"] is True

        # Unauthorized user checks
        assert (
            client.patch(
                f"/api/v1/chat/conversations/{c1}",
                headers=headers_bob,
                json={"title": "Hijacked"},
            ).status_code
            == 403
        )
        assert (
            client.patch(
                f"/api/v1/chat/conversations/{c1}",
                headers=headers_eve,
                json={"title": "Cross-org"},
            ).status_code
            == 404
        )

        # Pinned conversation appears first
        listed = client.get("/api/v1/chat/conversations", headers=headers_alice).json()["data"][
            "items"
        ]
        assert [item["id"] for item in listed] == [c1, c2]

        # Search query filters by title
        filtered = client.get(
            "/api/v1/chat/conversations?q=Quarterly",
            headers=headers_alice,
        ).json()["data"]["items"]
        assert [item["id"] for item in filtered] == [c1]

        # Archive c1 and confirm default listing excludes it, include_archived includes it
        arch_resp = client.patch(
            f"/api/v1/chat/conversations/{c1}",
            headers=headers_alice,
            json={"is_archived": True},
        )
        assert arch_resp.status_code == 200
        assert arch_resp.json()["data"]["is_archived"] is True

        active_resp = client.get("/api/v1/chat/conversations", headers=headers_alice)
        active_only = active_resp.json()["data"]["items"]
        assert [item["id"] for item in active_only] == [c2]

        with_archived = client.get(
            "/api/v1/chat/conversations?include_archived=true",
            headers=headers_alice,
        ).json()["data"]["items"]
        assert len(with_archived) == 2
    finally:
        app.dependency_overrides.clear()


async def test_message_feedback_and_regenerate_json_and_stream(db_session: Session) -> None:
    fixtures = _seed_ux_fixtures(db_session)
    alice: User = fixtures["alice"]  # type: ignore[assignment]
    bob: User = fixtures["bob"]  # type: ignore[assignment]
    doc: Document = fixtures["doc"]  # type: ignore[assignment]
    await _ingest_travel_chunk(db_session, doc)

    counter = {"calls": 0}
    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: _counting_gateway(counter)
    try:
        client = TestClient(app)
        headers_alice = _auth_header(alice)
        headers_bob = _auth_header(bob)

        first = client.post(
            "/api/v1/chat/completions",
            headers=headers_alice,
            json={"message": "How much are travel meals reimbursed per day?"},
        )
        assert first.status_code == 200
        assistant_msg = first.json()["data"]
        conv_id = assistant_msg["conversation_id"]
        assert "Answer #1" in assistant_msg["content"]

        # Feedback on assistant message (up -> down + comment -> clear)
        fb_up = client.post(
            f"/api/v1/chat/messages/{assistant_msg['id']}/feedback",
            headers=headers_alice,
            json={"feedback": "up"},
        )
        assert fb_up.status_code == 200
        assert fb_up.json()["data"]["feedback"] == "up"

        fb_down = client.post(
            f"/api/v1/chat/messages/{assistant_msg['id']}/feedback",
            headers=headers_alice,
            json={"feedback": "down", "feedback_comment": "Needs more detail"},
        )
        assert fb_down.status_code == 200
        assert fb_down.json()["data"]["feedback"] == "down"
        assert fb_down.json()["data"]["feedback_comment"] == "Needs more detail"

        fb_clear = client.post(
            f"/api/v1/chat/messages/{assistant_msg['id']}/feedback",
            headers=headers_alice,
            json={"feedback": None},
        )
        assert fb_clear.status_code == 200
        assert fb_clear.json()["data"]["feedback"] is None

        # Non-owner cannot submit feedback or regenerate
        assert (
            client.post(
                f"/api/v1/chat/messages/{assistant_msg['id']}/feedback",
                headers=headers_bob,
                json={"feedback": "up"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/chat/conversations/{conv_id}/regenerate",
                headers=headers_bob,
                json={"stream": False},
            ).status_code
            == 403
        )

        # User-role message cannot receive feedback
        msgs_before = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages",
            headers=headers_alice,
        ).json()["data"]["items"]
        user_msg_id = msgs_before[0]["id"]
        assert (
            client.post(
                f"/api/v1/chat/messages/{user_msg_id}/feedback",
                headers=headers_alice,
                json={"feedback": "up"},
            ).status_code
            == 400
        )

        # Regenerate (JSON): replaces assistant #1 without duplicating user prompt
        regen_json = client.post(
            f"/api/v1/chat/conversations/{conv_id}/regenerate",
            headers=headers_alice,
            json={"stream": False},
        )
        assert regen_json.status_code == 200
        regen_data = regen_json.json()["data"]
        assert "Answer #2" in regen_data["content"]
        assert regen_data["sequence_number"] == 2

        msgs_after_json = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages",
            headers=headers_alice,
        ).json()["data"]["items"]
        assert len(msgs_after_json) == 2

        # Regenerate (SSE stream): replaces assistant #2 and emits metadata -> token -> done
        with client.stream(
            "POST",
            f"/api/v1/chat/conversations/{conv_id}/regenerate",
            headers=headers_alice,
            json={"stream": True},
        ) as stream_resp:
            assert stream_resp.status_code == 200
            raw = "".join(stream_resp.iter_text())

        assert "event: metadata" in raw
        assert "event: token" in raw
        assert "event: done" in raw
        assert "Regenerated #3" in raw

        msgs_after_stream = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages",
            headers=headers_alice,
        ).json()["data"]["items"]
        assert len(msgs_after_stream) == 2
        assert "Regenerated #3" in msgs_after_stream[1]["content"]
    finally:
        app.dependency_overrides.clear()
