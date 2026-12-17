"""End-to-end RAG isolation tests combining embeddings, vector store, permissions, and LLM."""

import json
import os
import uuid

import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.db.models import Document, KnowledgeBase, Organization
from app.schemas.rag import DocumentChunkDTO, RetrievalQueryDTO
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.rag import (
    ChunkIngestionService,
    PgVectorSearchService,
    RAGOrchestrator,
    RetrievalPermissions,
    RetrievalService,
)


def _build_mock_llm_gateway(captured_prompts: list[str]) -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        captured_prompts.append(payload["messages"][-1]["content"])
        return httpx.Response(
            200,
            json={
                "message": {"content": "Answer grounded in retrieved context [Source 1]."},
                "prompt_eval_count": 15,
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


async def _run_end_to_end_rag_isolation(session: Session) -> None:
    org_a = Organization(name="Org Alpha", slug=f"rag-a-{uuid.uuid4().hex[:8]}")
    org_b = Organization(name="Org Beta", slug=f"rag-b-{uuid.uuid4().hex[:8]}")
    session.add_all([org_a, org_b])
    session.flush()

    kb_public = KnowledgeBase(organization_id=org_a.id, name="Public Handbook")
    kb_restricted = KnowledgeBase(organization_id=org_a.id, name="Restricted Finance")
    kb_beta = KnowledgeBase(organization_id=org_b.id, name="Beta Corp KB")
    session.add_all([kb_public, kb_restricted, kb_beta])
    session.flush()

    doc_public = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_public.id,
        title="onboarding.pdf",
        storage_key=f"{org_a.id}/onboarding.pdf",
        content_type="application/pdf",
    )
    doc_restricted = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_restricted.id,
        title="q4_payroll.pdf",
        storage_key=f"{org_a.id}/q4_payroll.pdf",
        content_type="application/pdf",
    )
    doc_beta = Document(
        organization_id=org_b.id,
        knowledge_base_id=kb_beta.id,
        title="beta_merger.pdf",
        storage_key=f"{org_b.id}/beta_merger.pdf",
        content_type="application/pdf",
    )
    session.add_all([doc_public, doc_restricted, doc_beta])
    session.flush()

    embedding_service = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=1536),
        expected_dimensions=1536,
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
        ),
    )
    vector_search = PgVectorSearchService(
        db=session,
        dimensions=1536,
        expected_model="local-hash-v1",
    )
    ingestion = ChunkIngestionService(embedding_service, vector_search)
    await ingestion.ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc_public.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_public.id,
                chunk_index=0,
                content="New hires complete security onboarding during week one.",
                metadata={"source": "onboarding.pdf", "clearance": "public"},
            ),
            DocumentChunkDTO(
                document_id=doc_restricted.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_restricted.id,
                chunk_index=0,
                content="Executive payroll compensation summary for Q4.",
                metadata={"source": "q4_payroll.pdf", "clearance": "restricted"},
            ),
            DocumentChunkDTO(
                document_id=doc_beta.id,
                organization_id=org_b.id,
                knowledge_base_id=kb_beta.id,
                chunk_index=0,
                content="Beta Corp confidential acquisition plan and onboarding.",
                metadata={"source": "beta_merger.pdf", "clearance": "public"},
            ),
        ]
    )

    captured_prompts: list[str] = []
    orchestrator = RAGOrchestrator(
        retrieval_service=RetrievalService(embedding_service, vector_search),
        llm_gateway=_build_mock_llm_gateway(captured_prompts),
    )

    # 1. Org A user permitted on kb_public gets grounded answer without Org B or restricted KB
    resp_ok = await orchestrator.answer_query(
        query=RetrievalQueryDTO(organization_id=org_a.id, query="security onboarding week one"),
        permissions=RetrievalPermissions(
            organization_id=org_a.id,
            allowed_knowledge_base_ids=[kb_public.id],
            required_metadata_scope={"clearance": "public"},
        ),
    )
    assert resp_ok.grounded is True
    assert len(resp_ok.citations) == 1
    assert resp_ok.citations[0].document_id == doc_public.id
    assert "Beta Corp" not in captured_prompts[0]
    assert "payroll" not in captured_prompts[0]

    # 2. Org A user attempting to query kb_restricted or kb_beta is denied -> ungrounded empty
    resp_denied_kb = await orchestrator.answer_query(
        query=RetrievalQueryDTO(
            organization_id=org_a.id,
            knowledge_base_ids=[kb_restricted.id, kb_beta.id],
            query="payroll acquisition",
        ),
        permissions=RetrievalPermissions(
            organization_id=org_a.id,
            allowed_knowledge_base_ids=[kb_public.id],
        ),
    )
    assert resp_denied_kb.grounded is False
    assert resp_denied_kb.citations == []
    assert resp_denied_kb.sources == []
    assert len(captured_prompts) == 1  # LLM was never invoked for empty/denied retrieval


async def test_rag_end_to_end_isolation_sqlite(db_session: Session) -> None:
    await _run_end_to_end_rag_isolation(db_session)


@pytest.mark.skipif(
    os.getenv("RUN_PGVECTOR_TESTS") != "1",
    reason="Set RUN_PGVECTOR_TESTS=1 to run against live PostgreSQL + pgvector.",
)
async def test_rag_end_to_end_isolation_live_postgresql() -> None:
    pg_url = os.getenv(
        "PGVECTOR_TEST_DATABASE_URL",
        "postgresql+psycopg://enterprise_ai:replace-with-local-db-password@localhost:5433/enterprise_ai_db",
    )
    engine = create_engine(pg_url)
    PgSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = PgSession()
    try:
        await _run_end_to_end_rag_isolation(session)
    finally:
        session.rollback()
        session.close()
        engine.dispose()
