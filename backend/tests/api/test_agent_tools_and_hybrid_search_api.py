"""API tests for Hybrid/Vector/Keyword search modes, reranking, and Agent tool calling."""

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
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


async def test_hybrid_keyword_vector_search_modes_and_reranker(db_session: Session) -> None:
    org = Organization(name="Search Org", slug=f"search-{uuid.uuid4().hex[:6]}")
    db_session.add(org)
    db_session.flush()
    user = User(
        organization_id=org.id, email="s@search.example", full_name="S", hashed_password="h"
    )
    kb = KnowledgeBase(organization_id=org.id, name="Runbooks")
    db_session.add_all([user, kb])
    db_session.flush()
    doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="incident_sla.md",
        storage_key=f"{org.id}/incident_sla.md",
        content_type="text/markdown",
    )
    db_session.add(doc)
    db_session.flush()

    emb = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=768),
        expected_dimensions=768,
    )
    vec = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    await ChunkIngestionService(emb, vec).ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc.id,
                organization_id=org.id,
                knowledge_base_id=kb.id,
                chunk_index=0,
                content="Error code ERR-9041 indicates primary PostgreSQL failover timeout.",
                metadata={"source": "incident_sla.md"},
            )
        ]
    )
    db_session.commit()

    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)
        headers = _auth_header(user)

        for mode in ("hybrid", "vector", "keyword"):
            resp = client.post(
                "/api/v1/search",
                headers=headers,
                json={"query": "ERR-9041 failover", "mode": mode, "use_reranker": True},
            )
            assert resp.status_code == 200
            data = resp.json()["data"]
            assert data["mode"] == mode
            assert data["reranked"] is True
            assert data["total"] == 1
            assert data["items"][0]["document_title"] == "incident_sla.md"
    finally:
        app.dependency_overrides.clear()


async def test_agent_tools_endpoint_and_tool_calling_chat(db_session: Session) -> None:
    org = Organization(name="Agent Tool Org", slug=f"atool-{uuid.uuid4().hex[:6]}")
    db_session.add(org)
    db_session.flush()
    user = User(organization_id=org.id, email="a@atool.example", full_name="A", hashed_password="h")
    kb = KnowledgeBase(organization_id=org.id, name="Policies")
    db_session.add_all([user, kb])
    db_session.commit()

    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        if calls["count"] == 1:
            call_payload = '{"tool": "knowledge_base_stats", "arguments": {}}'
            return httpx.Response(
                200,
                json={"message": {"content": f"<tool_call>{call_payload}</tool_call>"}},
            )
        payload = json.loads(request.content.decode())
        assert "Policies: 0 document(s)" in payload["messages"][-1]["content"]
        return httpx.Response(
            200,
            json={"message": {"content": "You currently have Policies with 0 documents."}},
        )

    gateway = LLMGateway(
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
            OPTIONAL_AI_PROVIDER="ollama",
        )
    )
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: gateway
    try:
        client = TestClient(app)
        headers = _auth_header(user)

        tools_resp = client.get("/api/v1/agents/tools", headers=headers)
        assert tools_resp.status_code == 200
        tool_names = {t["name"] for t in tools_resp.json()["data"]}
        expected = {"calculator", "current_datetime", "knowledge_base_stats", "knowledge_search"}
        assert expected <= tool_names

        # Invalid tool rejected with 400
        bad_agent = client.post(
            "/api/v1/agents",
            headers=headers,
            json={
                "name": "Bad Tool Bot",
                "system_prompt": "Prompt",
                "enabled_tools": ["nonexistent_tool"],
            },
        )
        assert bad_agent.status_code == 400

        # Create tool-enabled agent
        created = client.post(
            "/api/v1/agents",
            headers=headers,
            json={
                "name": "Workspace Analyst",
                "system_prompt": "Check workspace inventory and calculate metrics.",
                "knowledge_base_ids": [str(kb.id)],
                "enabled_tools": ["knowledge_base_stats", "calculator"],
                "allow_general_fallback": True,
            },
        )
        assert created.status_code == 200
        agent = created.json()["data"]
        assert agent["enabled_tools"] == ["knowledge_base_stats", "calculator"]

        # Chat executes tool call and records tool_calls trace in metadata
        chat_resp = client.post(
            f"/api/v1/agents/{agent['id']}/chat",
            headers=headers,
            json={"message": "How many documents are in my knowledge bases?"},
        )
        assert chat_resp.status_code == 200
        msg = chat_resp.json()["data"]
        assert msg["content"] == "You currently have Policies with 0 documents."
        assert len(msg["metadata"]["tool_calls"]) == 1
        assert msg["metadata"]["tool_calls"][0]["tool"] == "knowledge_base_stats"
        assert msg["metadata"]["tool_calls"][0]["success"] is True
    finally:
        app.dependency_overrides.clear()
