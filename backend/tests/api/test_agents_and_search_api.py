"""API tests for AI Agents CRUD, agent-bound chat, and standalone semantic search."""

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


def _auth_header(user: User, allowed_kb_ids: list[uuid.UUID] | None = None) -> dict[str, str]:
    claims: dict[str, object] = {"org_id": str(user.organization_id), "role": "member"}
    if allowed_kb_ids is not None:
        claims["allowed_kb_ids"] = [str(kb_id) for kb_id in allowed_kb_ids]
    token = create_access_token(subject=str(user.id), claims=claims)
    return {"Authorization": f"Bearer {token}"}


async def _seed_fixtures(db_session: Session) -> dict[str, object]:
    org_a = Organization(name="Alpha Agents", slug=f"alpha-{uuid.uuid4().hex[:8]}")
    org_b = Organization(name="Beta Agents", slug=f"beta-{uuid.uuid4().hex[:8]}")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email="alice@alpha.example",
        full_name="Alice",
        hashed_password="h",
    )
    user_b = User(
        organization_id=org_b.id,
        email="bob@beta.example",
        full_name="Bob",
        hashed_password="h",
    )
    kb_hr = KnowledgeBase(organization_id=org_a.id, name="HR Policies")
    kb_eng = KnowledgeBase(organization_id=org_a.id, name="Engineering Runbooks")
    kb_beta = KnowledgeBase(organization_id=org_b.id, name="Beta Secrets")
    db_session.add_all([user_a, user_b, kb_hr, kb_eng, kb_beta])
    db_session.flush()

    doc_hr = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_hr.id,
        title="hr_handbook.pdf",
        storage_key=f"{org_a.id}/hr_handbook.pdf",
        content_type="application/pdf",
    )
    doc_eng = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_eng.id,
        title="deployment_guide.md",
        storage_key=f"{org_a.id}/deployment_guide.md",
        content_type="text/markdown",
    )
    doc_beta = Document(
        organization_id=org_b.id,
        knowledge_base_id=kb_beta.id,
        title="beta_roadmap.pdf",
        storage_key=f"{org_b.id}/beta_roadmap.pdf",
        content_type="application/pdf",
    )
    db_session.add_all([doc_hr, doc_eng, doc_beta])
    db_session.flush()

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
                document_id=doc_hr.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_hr.id,
                chunk_index=0,
                content="Parental leave policy provides 16 weeks paid leave for employees.",
                metadata={"department": "hr"},
            ),
            DocumentChunkDTO(
                document_id=doc_eng.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_eng.id,
                chunk_index=0,
                content="Zero downtime Kubernetes deployment rollback guide using Helm.",
                metadata={"department": "eng"},
            ),
            DocumentChunkDTO(
                document_id=doc_beta.id,
                organization_id=org_b.id,
                knowledge_base_id=kb_beta.id,
                chunk_index=0,
                content="Beta Corp confidential parental leave and Kubernetes merger roadmap.",
                metadata={"department": "exec"},
            ),
        ]
    )
    db_session.commit()

    return {
        "org_a": org_a,
        "org_b": org_b,
        "user_a": user_a,
        "user_b": user_b,
        "kb_hr": kb_hr,
        "kb_eng": kb_eng,
        "kb_beta": kb_beta,
        "doc_hr": doc_hr,
        "doc_eng": doc_eng,
    }


def _capturing_gateway(captured_system_prompts: list[str]) -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        captured_system_prompts.append(payload["messages"][0]["content"])
        if payload.get("stream"):
            ndjson = (
                json.dumps({"message": {"content": "HR Bot: "}})
                + "\n"
                + json.dumps({"message": {"content": "16 weeks leave [Source 1]."}})
                + "\n"
            )
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "message": {"content": "HR Specialist reply citing [Source 1]."},
                "prompt_eval_count": 20,
                "eval_count": 10,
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


def test_agents_and_search_require_auth() -> None:
    client = TestClient(app)
    agent_id = uuid.uuid4()
    assert client.get("/api/v1/agents").status_code == 401
    assert (
        client.post("/api/v1/agents", json={"name": "A", "system_prompt": "B"}).status_code == 401
    )
    assert client.post(f"/api/v1/agents/{agent_id}/chat", json={"message": "hi"}).status_code == 401
    assert client.post("/api/v1/search", json={"query": "leave policy"}).status_code == 401


async def test_agent_crud_and_tenant_kb_isolation(db_session: Session) -> None:
    fixtures = await _seed_fixtures(db_session)
    user_a: User = fixtures["user_a"]  # type: ignore[assignment]
    user_b: User = fixtures["user_b"]  # type: ignore[assignment]
    kb_hr: KnowledgeBase = fixtures["kb_hr"]  # type: ignore[assignment]
    kb_eng: KnowledgeBase = fixtures["kb_eng"]  # type: ignore[assignment]
    kb_beta: KnowledgeBase = fixtures["kb_beta"]  # type: ignore[assignment]

    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)
        headers_a = _auth_header(user_a)
        headers_b = _auth_header(user_b)

        # Reject assigning another tenant's KB
        cross_kb = client.post(
            "/api/v1/agents",
            headers=headers_a,
            json={
                "name": "Bad Agent",
                "system_prompt": "Prompt",
                "knowledge_base_ids": [str(kb_beta.id)],
            },
        )
        assert cross_kb.status_code == 404

        # Reject assigning a KB forbidden by user's allowed_kb_ids
        restricted_headers = _auth_header(user_a, allowed_kb_ids=[kb_hr.id])
        forbidden_kb = client.post(
            "/api/v1/agents",
            headers=restricted_headers,
            json={
                "name": "Restricted Agent",
                "system_prompt": "Prompt",
                "knowledge_base_ids": [str(kb_eng.id)],
            },
        )
        assert forbidden_kb.status_code == 403

        # Create valid HR specialist agent
        create_resp = client.post(
            "/api/v1/agents",
            headers=headers_a,
            json={
                "name": "HR Specialist",
                "description": "Answers HR policy questions",
                "system_prompt": "You are Acme Corp's HR Policy Specialist.",
                "knowledge_base_ids": [str(kb_hr.id)],
                "allow_general_fallback": False,
            },
        )
        assert create_resp.status_code == 200
        agent_data = create_resp.json()["data"]
        agent_id = agent_data["id"]
        assert agent_data["name"] == "HR Specialist"
        assert agent_data["knowledge_base_ids"] == [str(kb_hr.id)]

        # Duplicate name within same org fails with 409
        dup_resp = client.post(
            "/api/v1/agents",
            headers=headers_a,
            json={"name": "hr specialist", "system_prompt": "Duplicate"},
        )
        assert dup_resp.status_code == 409

        # Cross-tenant isolation: Org B cannot view, update, or delete Org A agent
        assert client.get(f"/api/v1/agents/{agent_id}", headers=headers_b).status_code == 404
        assert (
            client.patch(
                f"/api/v1/agents/{agent_id}",
                headers=headers_b,
                json={"name": "Hijacked"},
            ).status_code
            == 404
        )
        assert client.delete(f"/api/v1/agents/{agent_id}", headers=headers_b).status_code == 404

        # List & update
        list_resp = client.get("/api/v1/agents", headers=headers_a)
        assert list_resp.status_code == 200
        assert list_resp.json()["data"]["total"] == 1

        patch_resp = client.patch(
            f"/api/v1/agents/{agent_id}",
            headers=headers_a,
            json={"knowledge_base_ids": [str(kb_hr.id), str(kb_eng.id)], "is_active": True},
        )
        assert patch_resp.status_code == 200
        assert len(patch_resp.json()["data"]["knowledge_base_ids"]) == 2

        # Delete cleanly
        del_resp = client.delete(f"/api/v1/agents/{agent_id}", headers=headers_a)
        assert del_resp.status_code == 200
        assert client.get(f"/api/v1/agents/{agent_id}", headers=headers_a).status_code == 404
    finally:
        app.dependency_overrides.clear()


async def test_agent_chat_binding_and_kb_scoping(db_session: Session) -> None:
    fixtures = await _seed_fixtures(db_session)
    user_a: User = fixtures["user_a"]  # type: ignore[assignment]
    kb_hr: KnowledgeBase = fixtures["kb_hr"]  # type: ignore[assignment]
    doc_hr: Document = fixtures["doc_hr"]  # type: ignore[assignment]
    captured_prompts: list[str] = []

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: _capturing_gateway(captured_prompts)
    try:
        client = TestClient(app)
        headers_a = _auth_header(user_a)

        agent = client.post(
            "/api/v1/agents",
            headers=headers_a,
            json={
                "name": "HR Only Bot",
                "system_prompt": "Always speak as HR Only Bot.",
                "knowledge_base_ids": [str(kb_hr.id)],
                "allow_general_fallback": False,
            },
        ).json()["data"]
        agent_id = agent["id"]

        # 1. Asking HR question via /agents/{id}/chat injects custom prompt & retrieves HR doc
        hr_chat = client.post(
            f"/api/v1/agents/{agent_id}/chat",
            headers=headers_a,
            json={"message": "What is the parental leave policy?"},
        )
        assert hr_chat.status_code == 200
        hr_msg = hr_chat.json()["data"]
        assert hr_msg["grounded"] is True
        assert hr_msg["citations"][0]["document_id"] == str(doc_hr.id)
        assert hr_msg["metadata"]["agent_id"] == agent_id
        assert "Always speak as HR Only Bot." in captured_prompts[-1]

        # 2. Verify conversation records agent_id
        conv_id = hr_msg["conversation_id"]
        conv_summary = client.get(f"/api/v1/chat/conversations/{conv_id}", headers=headers_a)
        assert conv_summary.status_code == 200
        assert conv_summary.json()["data"]["agent_id"] == agent_id

        # 3. Asking Engineering Kubernetes question to HR-scoped agent must NOT leak kb_eng docs
        eng_chat = client.post(
            "/api/v1/chat/completions",
            headers=headers_a,
            json={
                "agent_id": agent_id,
                "message": "Kubernetes Helm rollback deployment",
            },
        )
        assert eng_chat.status_code == 200
        eng_msg = eng_chat.json()["data"]
        assert all(c["knowledge_base_id"] == str(kb_hr.id) for c in eng_msg["citations"])

        # 4. Streaming via /agents/{id}/chat yields SSE events and persists turn
        with client.stream(
            "POST",
            f"/api/v1/agents/{agent_id}/chat",
            headers=headers_a,
            json={"message": "Parental leave weeks?", "stream": True},
        ) as sse_resp:
            assert sse_resp.status_code == 200
            raw_sse = "".join(sse_resp.iter_text())
        assert "event: metadata" in raw_sse
        assert "HR Bot: 16 weeks leave [Source 1]." in raw_sse
        assert "event: done" in raw_sse
    finally:
        app.dependency_overrides.clear()


async def test_direct_semantic_search_permissions_and_enrichment(db_session: Session) -> None:
    fixtures = await _seed_fixtures(db_session)
    user_a: User = fixtures["user_a"]  # type: ignore[assignment]
    kb_hr: KnowledgeBase = fixtures["kb_hr"]  # type: ignore[assignment]
    doc_hr: Document = fixtures["doc_hr"]  # type: ignore[assignment]

    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)

        # Unfiltered Org A search returns Org A documents with title enrichment, never Org B
        resp_all = client.post(
            "/api/v1/search",
            headers=_auth_header(user_a),
            json={"query": "parental leave policy", "top_k": 5},
        )
        assert resp_all.status_code == 200
        data_all = resp_all.json()["data"]
        assert data_all["total"] >= 1
        assert data_all["embedding_provider"] == "local_hash"
        assert data_all["items"][0]["document_id"] == str(doc_hr.id)
        assert data_all["items"][0]["document_title"] == "hr_handbook.pdf"

        # RBAC restricted user cannot see kb_eng even when requesting all KBs
        resp_rbac = client.post(
            "/api/v1/search",
            headers=_auth_header(user_a, allowed_kb_ids=[kb_hr.id]),
            json={"query": "Kubernetes Helm rollback", "top_k": 5},
        )
        assert resp_rbac.status_code == 200
        items_rbac = resp_rbac.json()["data"]["items"]
        assert all(item["knowledge_base_id"] == str(kb_hr.id) for item in items_rbac)
    finally:
        app.dependency_overrides.clear()
