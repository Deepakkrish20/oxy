"""Standalone permission-aware semantic document search service."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.db.models import Document
from app.schemas.rag import RetrievalQueryDTO
from app.schemas.search import (
    SemanticSearchRequest,
    SemanticSearchResponse,
    SemanticSearchResultItem,
)
from app.services.rag.orchestrator import RetrievalService
from app.services.rag.permissions import RetrievalPermissions


class DocumentSearchService:
    """Exposes RetrievalService directly with tenant isolation and document title enrichment."""

    def __init__(
        self,
        db: Session,
        retrieval_service: RetrievalService,
        settings: Settings | None = None,
    ) -> None:
        self._db = db
        self._retrieval = retrieval_service
        self._settings = settings or get_settings()

    def _load_document_titles(
        self, organization_id: UUID, document_ids: list[UUID]
    ) -> dict[UUID, str]:
        if not document_ids:
            return {}
        rows = self._db.execute(
            select(Document.id, Document.title).where(
                Document.organization_id == organization_id,
                Document.id.in_(document_ids),
            )
        ).all()
        return {doc_id: title for doc_id, title in rows}

    async def search(
        self, tenant: TenantContext, payload: SemanticSearchRequest
    ) -> SemanticSearchResponse:
        """Execute permission-filtered vector similarity search and enrich chunk document titles."""
        query_dto = RetrievalQueryDTO(
            organization_id=tenant.organization_id,
            knowledge_base_ids=payload.knowledge_base_ids,
            query=payload.query,
            top_k=payload.top_k,
            min_score=payload.min_score,
            metadata_filters=payload.metadata_filters,
        )
        permissions = RetrievalPermissions(
            organization_id=tenant.organization_id,
            allowed_knowledge_base_ids=tenant.allowed_knowledge_base_ids,
        )

        hits = await self._retrieval.retrieve_with_permissions(query_dto, permissions)
        doc_ids = list({hit.chunk.document_id for hit in hits})
        titles_by_id = self._load_document_titles(tenant.organization_id, doc_ids)

        items = [
            SemanticSearchResultItem(
                document_id=hit.chunk.document_id,
                document_title=titles_by_id.get(hit.chunk.document_id),
                knowledge_base_id=hit.chunk.knowledge_base_id,
                chunk_index=hit.chunk.chunk_index,
                score=hit.score,
                content=hit.chunk.content,
                metadata=hit.chunk.metadata,
            )
            for hit in hits
        ]

        return SemanticSearchResponse(
            query=payload.query,
            total=len(items),
            embedding_provider=self._settings.EMBEDDING_PROVIDER,
            embedding_model=self._settings.EMBEDDING_MODEL_NAME,
            items=items,
        )
