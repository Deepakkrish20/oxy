"""Tenant-scoped repository for Document metadata, chunks, and status lifecycle."""

import uuid

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.db.models import Document, DocumentChunk, KnowledgeBase
from app.db.repositories.base import TenantScopedRepository


class DocumentRepository(TenantScopedRepository[Document]):
    """Data access layer for documents strictly scoped to organization_id."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=Document)

    def knowledge_base_exists(
        self, organization_id: uuid.UUID, knowledge_base_id: uuid.UUID
    ) -> bool:
        """Verify that knowledge_base_id exists inside organization_id."""
        kb_id = self.db.execute(
            select(KnowledgeBase.id).where(
                KnowledgeBase.organization_id == organization_id,
                KnowledgeBase.id == knowledge_base_id,
            )
        ).scalar_one_or_none()
        return kb_id is not None

    def list_by_organization_and_kb(
        self,
        organization_id: uuid.UUID,
        knowledge_base_id: uuid.UUID | None = None,
        status: str | None = None,
        search_query: str | None = None,
        visibility: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Document], int]:
        """Return paginated documents scoped to organization_id with optional filters."""
        filters = [Document.organization_id == organization_id]
        if knowledge_base_id is not None:
            filters.append(Document.knowledge_base_id == knowledge_base_id)
        if status:
            filters.append(Document.status == status)
        if visibility == "visible":
            filters.append(Document.is_hidden.is_(False))
        elif visibility == "hidden":
            filters.append(Document.is_hidden.is_(True))
        if search_query and search_query.strip():
            filters.append(Document.title.ilike(f"%{search_query.strip()}%"))

        total = int(
            self.db.execute(select(func.count()).select_from(Document).where(*filters)).scalar_one()
        )
        items = list(
            self.db.execute(
                select(Document)
                .where(*filters)
                .order_by(Document.created_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    def list_reindex_targets(
        self,
        organization_id: uuid.UUID,
        knowledge_base_id: uuid.UUID | None = None,
        allowed_knowledge_base_ids: list[uuid.UUID] | None = None,
        include_indexed: bool = True,
        failed_only: bool = False,
    ) -> list[Document]:
        """Return documents inside tenant scope eligible for workspace/KB re-indexing."""
        filters = [Document.organization_id == organization_id]
        if knowledge_base_id is not None:
            filters.append(Document.knowledge_base_id == knowledge_base_id)
        elif allowed_knowledge_base_ids is not None:
            filters.append(Document.knowledge_base_id.in_(allowed_knowledge_base_ids))
        if failed_only:
            filters.append(Document.status == "failed")
        elif not include_indexed:
            filters.append(Document.status != "indexed")

        return list(
            self.db.execute(select(Document).where(*filters).order_by(Document.created_at.desc()))
            .scalars()
            .all()
        )

    def get_by_sha256(
        self,
        organization_id: uuid.UUID,
        knowledge_base_id: uuid.UUID,
        content_sha256: str,
    ) -> Document | None:
        """Find an existing non-failed document in the same KB with matching SHA-256."""
        stmt = select(Document).where(
            Document.organization_id == organization_id,
            Document.knowledge_base_id == knowledge_base_id,
            Document.content_sha256 == content_sha256,
            Document.status != "failed",
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def update_status(
        self,
        organization_id: uuid.UUID,
        document_id: uuid.UUID,
        status: str,
    ) -> Document | None:
        """Update document processing status inside tenant scope."""
        doc = self.get_by_id(organization_id, document_id)
        if doc is None:
            return None
        doc.status = status
        self.db.flush()
        return doc

    def get_by_external_source(
        self,
        organization_id: uuid.UUID,
        knowledge_base_id: uuid.UUID,
        external_source_id: str,
    ) -> Document | None:
        """Look up an existing synced document by external_source_id inside a KB."""
        stmt = select(Document).where(
            Document.organization_id == organization_id,
            Document.knowledge_base_id == knowledge_base_id,
            Document.external_source_id == external_source_id,
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def list_chunks(
        self,
        organization_id: uuid.UUID,
        document_id: uuid.UUID,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[DocumentChunk], int]:
        """List ordered chunks belonging to one tenant-scoped document."""
        filters = [
            DocumentChunk.organization_id == organization_id,
            DocumentChunk.document_id == document_id,
        ]
        total = int(
            self.db.execute(
                select(func.count()).select_from(DocumentChunk).where(*filters)
            ).scalar_one()
        )
        items = list(
            self.db.execute(
                select(DocumentChunk)
                .where(*filters)
                .order_by(DocumentChunk.chunk_index.asc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    def delete_chunks_for_document(
        self, organization_id: uuid.UUID, document_id: uuid.UUID
    ) -> None:
        """Remove all indexed chunks for a document before re-indexing."""
        stmt = delete(DocumentChunk).where(
            DocumentChunk.organization_id == organization_id,
            DocumentChunk.document_id == document_id,
        )
        self.db.execute(stmt)

    def reassign_chunks_knowledge_base(
        self,
        organization_id: uuid.UUID,
        document_id: uuid.UUID,
        target_kb_id: uuid.UUID,
    ) -> None:
        """Keep DocumentChunk.knowledge_base_id synchronized when moving a document."""
        stmt = (
            update(DocumentChunk)
            .where(
                DocumentChunk.organization_id == organization_id,
                DocumentChunk.document_id == document_id,
            )
            .values(knowledge_base_id=target_kb_id)
        )
        self.db.execute(stmt)
