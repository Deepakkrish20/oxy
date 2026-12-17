"""Cross-member E2E integration tests verifying Member 1, 2, 3, and 4 contracts."""

import json
import os
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.api.dependencies import get_db_session, get_llm_gateway
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Document, KnowledgeBase, Organization, User
from app.main import app
from app.schemas.rag import DocumentChunkDTO
from app.services.embeddings import (
    EmbeddingDimensionMismatchError,
    EmbeddingService,
    LocalHashEmbeddingProvider,
)
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.rag import ChunkIngestionService, PgVectorSearchService


def _mock_gateway(fail_mode: str = "none") -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        if fail_mode == "timeout":
            raise httpx.ReadTimeout("timeout", request=request)
        payload = json.loads(request.content.decode())
        user_content = payload["messages"][-1]["content"]
        return httpx.Response(
            200,
            json={
                "message": {
                    "content": (
                        f"Grounded response based on context "
                        f"({len(user_content)} chars) [Source 1]."
                    )
                },
                "prompt_eval_count": 22,
                "eval_count": 14,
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


async def _run_cross_member_e2e(session: Session) -> None:
    # 1. Seed multi-tenant entities (Org Alpha vs Org Beta)
    org_a = Organization(name="Org Alpha", slug=f"e2e-a-{uuid.uuid4().hex[:8]}")
    org_b = Organization(name="Org Beta", slug=f"e2e-b-{uuid.uuid4().hex[:8]}")
    session.add_all([org_a, org_b])
    session.flush()

    alice = User(
        organization_id=org_a.id,
        email=f"alice-{uuid.uuid4().hex[:6]}@alpha.example",
        full_name="Alice",
        hashed_password="h",
    )
    bob = User(
        organization_id=org_b.id,
        email=f"bob-{uuid.uuid4().hex[:6]}@beta.example",
        full_name="Bob",
        hashed_password="h",
    )
    kb_public = KnowledgeBase(organization_id=org_a.id, name="Public Docs")
    kb_private = KnowledgeBase(organization_id=org_a.id, name="Private Exec Docs")
    kb_beta = KnowledgeBase(organization_id=org_b.id, name="Beta Docs")
    session.add_all([alice, bob, kb_public, kb_private, kb_beta])
    session.flush()

    doc_public = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_public.id,
        title="security_guide.pdf",
        storage_key=f"{org_a.id}/security_guide.pdf",
        content_type="application/pdf",
    )
    doc_private = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_private.id,
        title="board_notes.pdf",
        storage_key=f"{org_a.id}/board_notes.pdf",
        content_type="application/pdf",
    )
    doc_beta = Document(
        organization_id=org_b.id,
        knowledge_base_id=kb_beta.id,
        title="beta_plan.pdf",
        storage_key=f"{org_b.id}/beta_plan.pdf",
        content_type="application/pdf",
    )
    session.add_all([doc_public, doc_private, doc_beta])
    session.commit()

    # 2. Member 3 Chunk Ingestion -> Member 1 Embedding + pgvector storage
    emb_service = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=1536),
        expected_dimensions=1536,
    )
    vec_store = PgVectorSearchService(
        db=session,
        dimensions=1536,
        expected_model="local-hash-v1",
    )
    ingestion = ChunkIngestionService(emb_service, vec_store)
    count = await ingestion.ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc_public.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_public.id,
                chunk_index=0,
                content="Enable hardware MFA and rotate JWT secrets quarterly.",
                metadata={"source": "security_guide.pdf", "page": 4},
            ),
            DocumentChunkDTO(
                document_id=doc_private.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_private.id,
                chunk_index=0,
                content="Board confidential compensation and acquisition strategy.",
                metadata={"source": "board_notes.pdf", "page": 1},
            ),
            DocumentChunkDTO(
                document_id=doc_beta.id,
                organization_id=org_b.id,
                knowledge_base_id=kb_beta.id,
                chunk_index=0,
                content="Beta Corp MFA hardware token deployment plan.",
                metadata={"source": "beta_plan.pdf", "page": 1},
            ),
        ]
    )
    assert count == 3
    session.commit()

    # Verify incompatible dimensions fail cleanly during ingestion
    with pytest.raises(EmbeddingDimensionMismatchError):
        await vec_store.upsert_chunks(
            [
                DocumentChunkDTO(
                    document_id=doc_public.id,
                    organization_id=org_a.id,
                    knowledge_base_id=kb_public.id,
                    chunk_index=1,
                    content="Invalid dimension chunk",
                    embedding=[0.5, 0.5],
                )
            ]
        )

    # 3. Member 4 JWT Contract -> Member 1 Chat API -> Grounded Reply + Citations
    alice_token = create_access_token(
        subject=str(alice.id),
        claims={
            "org_id": str(org_a.id),
            "role": "member",
            "allowed_kb_ids": [str(kb_public.id)],
        },
    )
    bob_token = create_access_token(
        subject=str(bob.id),
        claims={"org_id": str(org_b.id), "role": "member"},
    )

    app.dependency_overrides[get_db_session] = lambda: session
    app.dependency_overrides[get_llm_gateway] = lambda: _mock_gateway("none")
    try:
        client = TestClient(app)

        # Grounded chat scoped to Alice's permitted KB
        chat_resp = client.post(
            "/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {alice_token}"},
            json={"message": "What is our MFA and JWT secret rotation rule?"},
        )
        assert chat_resp.status_code == 200
        data = chat_resp.json()["data"]
        conv_id = data["conversation_id"]
        assert data["grounded"] is True
        assert len(data["citations"]) == 1
        assert data["citations"][0]["document_id"] == str(doc_public.id)

        # Alice querying a KB outside her allowed_kb_ids gets empty/ungrounded response
        denied_kb_resp = client.post(
            "/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {alice_token}"},
            json={
                "conversation_id": conv_id,
                "knowledge_base_ids": [str(kb_private.id)],
                "message": "Show board compensation strategy",
            },
        )
        assert denied_kb_resp.status_code == 200
        assert denied_kb_resp.json()["data"]["grounded"] is False
        assert denied_kb_resp.json()["data"]["citations"] == []

        # Bob (Org Beta) cannot read Alice's (Org Alpha) conversation
        cross_org = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages",
            headers={"Authorization": f"Bearer {bob_token}"},
        )
        assert cross_org.status_code == 404

        # Verify persisted history & citations via Member 2's pagination contract
        history = client.get(
            f"/api/v1/chat/conversations/{conv_id}/messages?limit=10&offset=0",
            headers={"Authorization": f"Bearer {alice_token}"},
        )
        assert history.status_code == 200
        assert history.json()["data"]["total"] == 4
        assert history.json()["data"]["items"][1]["citations"][0]["document_id"] == str(
            doc_public.id
        )
    finally:
        app.dependency_overrides.clear()


async def test_member_contracts_e2e_sqlite(db_session: Session) -> None:
    await _run_cross_member_e2e(db_session)


@pytest.mark.skipif(
    os.getenv("RUN_PGVECTOR_TESTS") != "1",
    reason="Set RUN_PGVECTOR_TESTS=1 to run against live PostgreSQL + pgvector.",
)
async def test_member_contracts_e2e_live_postgresql() -> None:
    pg_url = os.getenv(
        "PGVECTOR_TEST_DATABASE_URL",
        "postgresql+psycopg://enterprise_ai:replace-with-local-db-password@localhost:5433/enterprise_ai_db",
    )
    engine = create_engine(pg_url)
    PgSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = PgSession()
    try:
        await _run_cross_member_e2e(session)
    finally:
        # Clean up committed E2E test organizations (cascades to users, KBs, docs, chunks, chats)
        session.rollback()
        session.query(Organization).filter(Organization.slug.like("e2e-%")).delete(
            synchronize_session=False
        )
        session.commit()
        session.close()
        engine.dispose()
