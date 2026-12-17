"""API tests for Chat endpoints: auth, ownership, history, citations, streaming, and errors."""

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


def _make_auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


def _seed_chat_fixtures(db_session: Session) -> dict[str, object]:
    org_a = Organization(name="Alpha Corp", slug="alpha-chat")
    org_b = Organization(name="Beta Corp", slug="beta-chat")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a1 = User(
        organization_id=org_a.id,
        email="alice@alpha.example",
        full_name="Alice",
        hashed_password="h",
    )
    user_a2 = User(
        organization_id=org_a.id,
        email="bob@alpha.example",
        full_name="Bob",
        hashed_password="h",
    )
    user_b1 = User(
        organization_id=org_b.id,
        email="carol@beta.example",
        full_name="Carol",
        hashed_password="h",
    )
    kb_a = KnowledgeBase(organization_id=org_a.id, name="Alpha Policy KB")
    db_session.add_all([user_a1, user_a2, user_b1, kb_a])
    db_session.flush()

    doc_a = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_a.id,
        title="remote_work.pdf",
        storage_key=f"{org_a.id}/remote_work.pdf",
        content_type="application/pdf",
    )
    db_session.add(doc_a)
    db_session.commit()
    return {
        "org_a": org_a,
        "org_b": org_b,
        "user_a1": user_a1,
        "user_a2": user_a2,
        "user_b1": user_b1,
        "kb_a": kb_a,
        "doc_a": doc_a,
    }


async def _ingest_sample_chunk(db_session: Session, doc: Document) -> None:
    emb_service = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=1536),
        expected_dimensions=1536,
    )
    vec_store = PgVectorSearchService(
        db=db_session,
        dimensions=1536,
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
                content="Remote work stipend is provided annually for home office equipment.",
                metadata={"source": "remote_work.pdf", "page": 2},
            )
        ]
    )
    db_session.commit()


def _mock_gateway(mode: str = "ok") -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        if mode == "timeout":
            raise httpx.ReadTimeout("provider timeout", request=request)
        if mode == "error":
            return httpx.Response(500, json={"error": "upstream crash"})
        payload = json.loads(request.content.decode())
        if payload.get("stream"):
            ndjson = (
                json.dumps({"message": {"content": "Stipend "}})
                + "\n"
                + json.dumps({"message": {"content": "approved [Source 1]."}})
                + "\n"
            )
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "message": {"content": "You receive an annual remote work stipend [Source 1]."},
                "prompt_eval_count": 18,
                "eval_count": 11,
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


def test_chat_endpoints_reject_unauthenticated_requests() -> None:
    client = TestClient(app)
    conv_id = uuid.uuid4()

    assert client.post("/api/v1/chat/completions", json={"message": "Hi"}).status_code == 401
    assert client.get("/api/v1/chat/conversations").status_code == 401
    assert client.get(f"/api/v1/chat/conversations/{conv_id}").status_code == 401
    assert client.get(f"/api/v1/chat/conversations/{conv_id}/messages").status_code == 401
    assert client.delete(f"/api/v1/chat/conversations/{conv_id}").status_code == 401

    bad_token_resp = client.get(
        "/api/v1/chat/conversations",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert bad_token_resp.status_code == 401
    assert bad_token_resp.json()["error"]["code"] == "UNAUTHORIZED"


async def test_chat_completion_history_citations_pagination_and_ownership(
    db_session: Session,
) -> None:
    fixtures = _seed_chat_fixtures(db_session)
    doc_a: Document = fixtures["doc_a"]  # type: ignore[assignment]
    user_a1: User = fixtures["user_a1"]  # type: ignore[assignment]
    user_a2: User = fixtures["user_a2"]  # type: ignore[assignment]
    user_b1: User = fixtures["user_b1"]  # type: ignore[assignment]
    await _ingest_sample_chunk(db_session, doc_a)

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: _mock_gateway("ok")
    try:
        client = TestClient(app)
        headers_a1 = _make_auth_header(user_a1)
        headers_a2 = _make_auth_header(user_a2)
        headers_b1 = _make_auth_header(user_b1)

        # Turn 1 creates conversation + grounded answer + persisted citations
        r1 = client.post(
            "/api/v1/chat/completions",
            headers=headers_a1,
            json={"message": "What is the remote work stipend policy?"},
        )
        assert r1.status_code == 200
        d1 = r1.json()["data"]
        conv_id = d1["conversation_id"]
        assert d1["role"] == "assistant"
        assert d1["sequence_number"] == 2
        assert d1["grounded"] is True
        assert len(d1["citations"]) == 1
        assert d1["citations"][0]["document_id"] == str(doc_a.id)

        # Turn 2 appends to existing owned conversation
        r2 = client.post(
            "/api/v1/chat/completions",
            headers=headers_a1,
            json={
                "conversation_id": conv_id,
                "message": "Is equipment covered by remote work stipend?",
            },
        )
        assert r2.status_code == 200
        assert r2.json()["data"]["sequence_number"] == 4

        # Paginated conversation list shows 1 conversation for user_a1, 0 for user_a2
        convs_a1 = client.get("/api/v1/chat/conversations?limit=10&offset=0", headers=headers_a1)
        assert convs_a1.status_code == 200
        assert convs_a1.json()["data"]["total"] == 1
        assert (
            client.get("/api/v1/chat/conversations", headers=headers_a2).json()["data"]["total"]
            == 0
        )

        # Paginated message history preserves sequence order and citations
        msgs_page = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages?limit=2&offset=0",
            headers=headers_a1,
        )
        assert msgs_page.status_code == 200
        page_data = msgs_page.json()["data"]
        assert page_data["total"] == 4
        assert [m["sequence_number"] for m in page_data["items"]] == [1, 2]
        assert len(page_data["items"][1]["citations"]) == 1

        # Same-org different user gets 403 Forbidden on read, write, and delete
        assert (
            client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers_a2).status_code
            == 403
        )
        assert (
            client.get(
                f"/api/v1/chat/conversations/{conv_id}/messages", headers=headers_a2
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/chat/completions",
                headers=headers_a2,
                json={"conversation_id": conv_id, "message": "Hijack"},
            ).status_code
            == 403
        )
        assert (
            client.delete(f"/api/v1/chat/conversations/{conv_id}", headers=headers_a2).status_code
            == 403
        )

        # Different-org user gets 404 Not Found (never leaks cross-org existence)
        assert (
            client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers_b1).status_code
            == 404
        )

        # Owner deletes conversation cleanly
        del_resp = client.delete(f"/api/v1/chat/conversations/{conv_id}", headers=headers_a1)
        assert del_resp.status_code == 200
        assert (
            client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers_a1).status_code
            == 404
        )
    finally:
        app.dependency_overrides.clear()


async def test_chat_streaming_persists_message_and_citations(db_session: Session) -> None:
    fixtures = _seed_chat_fixtures(db_session)
    doc_a: Document = fixtures["doc_a"]  # type: ignore[assignment]
    user_a1: User = fixtures["user_a1"]  # type: ignore[assignment]
    await _ingest_sample_chunk(db_session, doc_a)

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: _mock_gateway("ok")
    try:
        client = TestClient(app)
        headers_a1 = _make_auth_header(user_a1)

        with client.stream(
            "POST",
            "/api/v1/chat/completions",
            headers=headers_a1,
            json={"message": "Tell me about remote work stipend", "stream": True},
        ) as resp:
            assert resp.status_code == 200
            assert resp.headers["content-type"].startswith("text/event-stream")
            raw_sse = "".join(resp.iter_text())

        assert "event: metadata" in raw_sse
        assert "event: token" in raw_sse
        assert "event: done" in raw_sse
        assert "Stipend approved [Source 1]." in raw_sse

        # Confirm streamed message and citation persisted in history
        convs = client.get("/api/v1/chat/conversations", headers=headers_a1).json()["data"]["items"]
        conv_id = convs[0]["id"]
        msgs = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages", headers=headers_a1
        ).json()["data"]["items"]
        assert len(msgs) == 2
        assert msgs[1]["content"] == "Stipend approved [Source 1]."
        assert msgs[1]["grounded"] is True
        assert len(msgs[1]["citations"]) == 1
    finally:
        app.dependency_overrides.clear()


async def test_chat_provider_failure_rolls_back_and_normalizes_error(
    db_session: Session,
) -> None:
    fixtures = _seed_chat_fixtures(db_session)
    doc_a: Document = fixtures["doc_a"]  # type: ignore[assignment]
    user_a1: User = fixtures["user_a1"]  # type: ignore[assignment]
    await _ingest_sample_chunk(db_session, doc_a)

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: _mock_gateway("timeout")
    try:
        client = TestClient(app)
        headers_a1 = _make_auth_header(user_a1)

        resp = client.post(
            "/api/v1/chat/completions",
            headers=headers_a1,
            json={"message": "Remote work equipment stipend?"},
        )
        assert resp.status_code == 504
        assert resp.json()["error"]["code"] == "LLM_TIMEOUT"

        # Transaction rolled back: no orphan conversation persisted
        convs = client.get("/api/v1/chat/conversations", headers=headers_a1).json()["data"]
        assert convs["total"] == 0

        # Mid-stream provider error emits SSE error event and rolls back
        with client.stream(
            "POST",
            "/api/v1/chat/completions",
            headers=headers_a1,
            json={"message": "Remote work equipment stipend?", "stream": True},
        ) as sse_resp:
            body = "".join(sse_resp.iter_text())
        assert "event: error" in body
        assert "LLM_TIMEOUT" in body
    finally:
        app.dependency_overrides.clear()
