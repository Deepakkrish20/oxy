"""Integration tests for pgvector storage, retrieval, metadata filters, and tenant scope."""

import os
import uuid

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

import app.db.models  # noqa: F401
from app.core.config import Settings
from app.core.exceptions import NotFoundException
from app.db.models import Document, KnowledgeBase, Organization
from app.schemas.rag import DocumentChunkDTO, RetrievalQueryDTO
from app.services.embeddings import (
    EmbeddingDimensionMismatchError,
    EmbeddingModelMismatchError,
    EmbeddingService,
    LocalHashEmbeddingProvider,
)
from app.services.rag import ChunkIngestionService, PgVectorSearchService, RetrievalService


def _local_settings(dimensions: int = 1536) -> Settings:
    return Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
        EMBEDDING_PROVIDER="local_hash",
        EMBEDDING_MODEL_NAME="local-hash-v1",
        EMBEDDING_DIMENSIONS=dimensions,
    )


async def _run_vector_search_lifecycle(session: Session) -> None:
    org_a = Organization(name="Org Alpha", slug=f"alpha-{uuid.uuid4().hex[:8]}")
    org_b = Organization(name="Org Beta", slug=f"beta-{uuid.uuid4().hex[:8]}")
    session.add_all([org_a, org_b])
    session.flush()

    kb_hr = KnowledgeBase(organization_id=org_a.id, name="HR Policies")
    kb_eng = KnowledgeBase(organization_id=org_a.id, name="Engineering")
    kb_beta = KnowledgeBase(organization_id=org_b.id, name="Beta Secret KB")
    session.add_all([kb_hr, kb_eng, kb_beta])
    session.flush()

    doc_hr = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_hr.id,
        title="leave_policy.pdf",
        storage_key=f"{org_a.id}/leave_policy.pdf",
        content_type="application/pdf",
    )
    doc_eng = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_eng.id,
        title="pgvector_architecture.md",
        storage_key=f"{org_a.id}/pgvector_architecture.md",
        content_type="text/markdown",
    )
    doc_beta = Document(
        organization_id=org_b.id,
        knowledge_base_id=kb_beta.id,
        title="beta_secrets.pdf",
        storage_key=f"{org_b.id}/beta_secrets.pdf",
        content_type="application/pdf",
    )
    session.add_all([doc_hr, doc_eng, doc_beta])
    session.flush()

    embedding_service = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=1536),
        expected_dimensions=1536,
        settings=_local_settings(),
    )
    vector_search = PgVectorSearchService(
        db=session,
        dimensions=1536,
        expected_model="local-hash-v1",
    )
    ingestion = ChunkIngestionService(embedding_service, vector_search)
    retrieval = RetrievalService(embedding_service, vector_search)

    # 1. Ingest chunks across two KBs in Org A and one KB in Org B
    inserted = await ingestion.ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc_hr.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_hr.id,
                chunk_index=0,
                content="Annual paid vacation leave policy and holiday approval process.",
                metadata={"department": "hr", "year": 2026},
            ),
            DocumentChunkDTO(
                document_id=doc_eng.id,
                organization_id=org_a.id,
                knowledge_base_id=kb_eng.id,
                chunk_index=0,
                content="PostgreSQL pgvector cosine similarity indexing for RAG retrieval.",
                metadata={"department": "engineering", "year": 2026},
            ),
            DocumentChunkDTO(
                document_id=doc_beta.id,
                organization_id=org_b.id,
                knowledge_base_id=kb_beta.id,
                chunk_index=0,
                content="PostgreSQL pgvector confidential Beta tenant benchmark data.",
                metadata={"department": "engineering", "year": 2026},
            ),
        ]
    )
    assert inserted == 3

    # 2. Similarity search scoped to Org A never leaks Org B
    org_a_results = await retrieval.retrieve(
        RetrievalQueryDTO(
            organization_id=org_a.id,
            query="pgvector cosine similarity retrieval",
            top_k=5,
        )
    )
    assert len(org_a_results) == 2
    assert org_a_results[0].chunk.document_id == doc_eng.id
    assert all(r.chunk.organization_id == org_a.id for r in org_a_results)

    # 3. Knowledge base scoping filters down to HR KB only
    kb_filtered = await retrieval.retrieve(
        RetrievalQueryDTO(
            organization_id=org_a.id,
            knowledge_base_ids=[kb_hr.id],
            query="pgvector cosine similarity retrieval",
            top_k=5,
        )
    )
    assert len(kb_filtered) == 1
    assert kb_filtered[0].chunk.knowledge_base_id == kb_hr.id

    # 4. Metadata filtering matches only matching chunks
    meta_filtered = await retrieval.retrieve(
        RetrievalQueryDTO(
            organization_id=org_a.id,
            query="policy",
            metadata_filters={"department": "hr"},
            top_k=5,
        )
    )
    assert len(meta_filtered) == 1
    assert meta_filtered[0].chunk.document_id == doc_hr.id

    # 5. Empty results when metadata filter or cross-tenant KB matches nothing
    empty_meta = await retrieval.retrieve(
        RetrievalQueryDTO(
            organization_id=org_a.id,
            query="policy",
            metadata_filters={"department": "finance"},
            top_k=5,
        )
    )
    assert empty_meta == []

    # Passing Org B's KB ID while querying as Org A must return empty (no access-control bypass!)
    cross_tenant_kb = await retrieval.retrieve(
        RetrievalQueryDTO(
            organization_id=org_a.id,
            knowledge_base_ids=[kb_beta.id],
            query="confidential",
            top_k=5,
        )
    )
    assert cross_tenant_kb == []

    # 6. Reject incompatible dimensions on insertion and search
    with pytest.raises(EmbeddingDimensionMismatchError):
        await vector_search.upsert_chunks(
            [
                DocumentChunkDTO(
                    document_id=doc_hr.id,
                    organization_id=org_a.id,
                    knowledge_base_id=kb_hr.id,
                    chunk_index=1,
                    content="Bad vector dimensions",
                    embedding=[0.1, 0.2, 0.3],
                )
            ]
        )

    with pytest.raises(EmbeddingDimensionMismatchError):
        await vector_search.similarity_search(
            [0.1, 0.2],
            RetrievalQueryDTO(organization_id=org_a.id, query="bad query"),
        )

    # 7. Reject incompatible embedding model
    with pytest.raises(EmbeddingModelMismatchError):
        await vector_search.upsert_chunks(
            [
                DocumentChunkDTO(
                    document_id=doc_hr.id,
                    organization_id=org_a.id,
                    knowledge_base_id=kb_hr.id,
                    chunk_index=2,
                    content="Mismatched model",
                    embedding=[0.0] * 1536,
                    embedding_model="some-other-model",
                )
            ]
        )

    # 8. Reject cross-tenant document/KB insertion
    with pytest.raises(NotFoundException):
        await vector_search.upsert_chunks(
            [
                DocumentChunkDTO(
                    document_id=doc_beta.id,
                    organization_id=org_a.id,
                    knowledge_base_id=kb_beta.id,
                    chunk_index=1,
                    content="Cross-tenant write attempt",
                    embedding=[0.0] * 1536,
                    embedding_model="local-hash-v1",
                )
            ]
        )


async def test_vector_search_sqlite_session(db_session: Session) -> None:
    await _run_vector_search_lifecycle(db_session)


@pytest.mark.skipif(
    os.getenv("RUN_PGVECTOR_TESTS") != "1",
    reason="Set RUN_PGVECTOR_TESTS=1 to run against live PostgreSQL + pgvector.",
)
async def test_vector_search_live_postgresql_pgvector() -> None:
    pg_url = os.getenv(
        "PGVECTOR_TEST_DATABASE_URL",
        "postgresql+psycopg://enterprise_ai:replace-with-local-db-password@localhost:5433/enterprise_ai_db",
    )
    engine = create_engine(pg_url)
    PgSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = PgSession()
    try:
        await _run_vector_search_lifecycle(session)
    finally:
        session.rollback()
        session.close()
        engine.dispose()
