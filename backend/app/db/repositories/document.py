"""Tenant-scoped repository for Document metadata and status lifecycle."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import Document, KnowledgeBase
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
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Document], int]:
        """Return paginated documents scoped to organization_id and optional knowledge_base_id."""
        filters = [Document.organization_id == organization_id]
        if knowledge_base_id is not None:
            filters.append(Document.knowledge_base_id == knowledge_base_id)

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
