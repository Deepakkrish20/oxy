"""pgvector-backed vector storage and tenant-isolated similarity search."""

import math
import uuid
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import cast, select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundException
from app.db.models import Document, DocumentChunk, KnowledgeBase
from app.schemas.rag import DocumentChunkDTO, RetrievalQueryDTO, RetrievedChunkDTO
from app.services.embeddings.base import (
    EmbeddingDimensionMismatchError,
    EmbeddingModelMismatchError,
)
from app.services.rag.interfaces import VectorSearchInterface


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=True))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class PgVectorSearchService(VectorSearchInterface):
    """Stores embeddings in document_chunks and performs tenant-scoped similarity retrieval."""

    def __init__(
        self,
        db: Session,
        dimensions: int = 1536,
        expected_model: str | None = None,
    ) -> None:
        self._db = db
        self._dimensions = dimensions
        self._expected_model = expected_model

    def _validate_vector(self, vector: list[float] | None, context: str) -> list[float]:
        if vector is None:
            raise EmbeddingDimensionMismatchError(
                expected=self._dimensions, actual=0, context=context
            )
        if len(vector) != self._dimensions:
            raise EmbeddingDimensionMismatchError(
                expected=self._dimensions, actual=len(vector), context=context
            )
        return vector

    def _verify_tenant_ownership(self, chunks: list[DocumentChunkDTO]) -> None:
        """Ensure every referenced Document and KnowledgeBase belongs to the chunk's tenant."""
        doc_org_pairs = {(c.document_id, c.organization_id) for c in chunks}
        kb_org_pairs = {(c.knowledge_base_id, c.organization_id) for c in chunks}

        for kb_id, org_id in kb_org_pairs:
            kb = self._db.execute(
                select(KnowledgeBase.id).where(
                    KnowledgeBase.id == kb_id,
                    KnowledgeBase.organization_id == org_id,
                )
            ).scalar_one_or_none()
            if kb is None:
                raise NotFoundException(
                    f"KnowledgeBase '{kb_id}' not found within organization scope."
                )

        for doc_id, org_id in doc_org_pairs:
            doc = self._db.execute(
                select(Document.id).where(
                    Document.id == doc_id,
                    Document.organization_id == org_id,
                )
            ).scalar_one_or_none()
            if doc is None:
                raise NotFoundException(f"Document '{doc_id}' not found within organization scope.")

    async def upsert_chunks(self, chunks: list[DocumentChunkDTO]) -> int:
        """Validate dimensions/model/ownership and upsert embedded chunks."""
        if not chunks:
            return 0

        for chunk in chunks:
            self._validate_vector(chunk.embedding, context="chunk embedding")
            if (
                self._expected_model is not None
                and chunk.embedding_model is not None
                and chunk.embedding_model != self._expected_model
            ):
                raise EmbeddingModelMismatchError(
                    expected=self._expected_model,
                    actual=chunk.embedding_model,
                )

        self._verify_tenant_ownership(chunks)

        upserted = 0
        for chunk in chunks:
            existing = self._db.execute(
                select(DocumentChunk).where(
                    DocumentChunk.organization_id == chunk.organization_id,
                    DocumentChunk.document_id == chunk.document_id,
                    DocumentChunk.chunk_index == chunk.chunk_index,
                )
            ).scalar_one_or_none()

            model_name = chunk.embedding_model or self._expected_model
            if existing is not None:
                existing.knowledge_base_id = chunk.knowledge_base_id
                existing.content = chunk.content
                existing.metadata_json = dict(chunk.metadata)
                existing.embedding = chunk.embedding
                existing.embedding_model = model_name
                existing.embedding_dimensions = self._dimensions
            else:
                self._db.add(
                    DocumentChunk(
                        organization_id=chunk.organization_id,
                        document_id=chunk.document_id,
                        knowledge_base_id=chunk.knowledge_base_id,
                        chunk_index=chunk.chunk_index,
                        content=chunk.content,
                        metadata_json=dict(chunk.metadata),
                        embedding=chunk.embedding,
                        embedding_model=model_name,
                        embedding_dimensions=self._dimensions,
                    )
                )
            upserted += 1

        self._db.flush()
        return upserted

    @staticmethod
    def _to_dto(row: DocumentChunk) -> DocumentChunkDTO:
        return DocumentChunkDTO(
            document_id=row.document_id,
            organization_id=row.organization_id,
            knowledge_base_id=row.knowledge_base_id,
            chunk_index=row.chunk_index,
            content=row.content,
            metadata=row.metadata_json or {},
            embedding=list(row.embedding) if row.embedding is not None else None,
            embedding_model=row.embedding_model,
        )

    @staticmethod
    def _matches_metadata(
        metadata: dict[str, Any], filters: dict[str, str | int | float | bool]
    ) -> bool:
        return all(metadata.get(k) == v for k, v in filters.items())

    async def similarity_search(
        self,
        query_vector: list[float],
        query: RetrievalQueryDTO,
    ) -> list[RetrievedChunkDTO]:
        """Execute tenant- and KB-scoped nearest-neighbor retrieval with metadata filters."""
        validated_query_vec = self._validate_vector(query_vector, context="query vector")
        dialect_name = self._db.bind.dialect.name if self._db.bind is not None else "sqlite"

        base_conditions = [
            DocumentChunk.organization_id == query.organization_id,
            KnowledgeBase.organization_id == query.organization_id,
            DocumentChunk.embedding.is_not(None),
        ]
        if query.knowledge_base_ids:
            base_conditions.append(DocumentChunk.knowledge_base_id.in_(query.knowledge_base_ids))

        if dialect_name == "postgresql":
            distance_expr = cast(DocumentChunk.embedding, Vector(self._dimensions)).cosine_distance(
                validated_query_vec
            )
            stmt = (
                select(DocumentChunk, distance_expr.label("distance"))
                .join(KnowledgeBase, DocumentChunk.knowledge_base_id == KnowledgeBase.id)
                .where(*base_conditions)
            )
            if query.metadata_filters:
                stmt = stmt.where(
                    cast(DocumentChunk.metadata_json, JSONB).contains(query.metadata_filters)
                )
            if self._expected_model is not None:
                stmt = stmt.where(
                    (DocumentChunk.embedding_model == self._expected_model)
                    | (DocumentChunk.embedding_model.is_(None))
                )
            stmt = stmt.order_by(distance_expr.asc()).limit(query.top_k)

            rows = self._db.execute(stmt).all()
            results: list[RetrievedChunkDTO] = []
            for chunk_row, distance in rows:
                score = float(1.0 - float(distance))
                if query.min_score is not None and score < query.min_score:
                    continue
                results.append(RetrievedChunkDTO(chunk=self._to_dto(chunk_row), score=score))
            return results

        # Dialect fallback (e.g., SQLite in isolated unit tests)
        stmt = (
            select(DocumentChunk)
            .join(KnowledgeBase, DocumentChunk.knowledge_base_id == KnowledgeBase.id)
            .where(*base_conditions)
        )
        candidates = list(self._db.execute(stmt).scalars().all())

        scored: list[RetrievedChunkDTO] = []
        for row in candidates:
            if query.metadata_filters and not self._matches_metadata(
                row.metadata_json or {}, query.metadata_filters
            ):
                continue
            if (
                self._expected_model is not None
                and row.embedding_model is not None
                and row.embedding_model != self._expected_model
            ):
                continue
            vec = list(row.embedding) if row.embedding is not None else []
            if len(vec) != self._dimensions:
                continue
            score = _cosine_similarity(validated_query_vec, vec)
            if query.min_score is not None and score < query.min_score:
                continue
            scored.append(RetrievedChunkDTO(chunk=self._to_dto(row), score=score))

        scored.sort(key=lambda item: item.score, reverse=True)
        return scored[: query.top_k]


def verify_kb_scope(
    db: Session, organization_id: uuid.UUID, knowledge_base_ids: list[uuid.UUID]
) -> list[uuid.UUID]:
    """Return only knowledge_base_ids that belong to the caller's organization_id."""
    if not knowledge_base_ids:
        return []
    rows = (
        db.execute(
            select(KnowledgeBase.id).where(
                KnowledgeBase.organization_id == organization_id,
                KnowledgeBase.id.in_(knowledge_base_ids),
            )
        )
        .scalars()
        .all()
    )
    return list(rows)
