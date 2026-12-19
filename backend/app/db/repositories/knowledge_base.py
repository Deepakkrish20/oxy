"""Tenant-scoped repository for KnowledgeBase collections and document counts."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import Document, KnowledgeBase
from app.db.repositories.base import TenantScopedRepository


class KnowledgeBaseRepository(TenantScopedRepository[KnowledgeBase]):
    """Data access layer for knowledge bases strictly scoped to organization_id."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=KnowledgeBase)

    def get_by_name(self, organization_id: uuid.UUID, name: str) -> KnowledgeBase | None:
        """Look up a knowledge base by exact case-insensitive name within organization_id."""
        stmt = select(KnowledgeBase).where(
            KnowledgeBase.organization_id == organization_id,
            func.lower(KnowledgeBase.name) == name.strip().lower(),
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def list_paginated(
        self,
        organization_id: uuid.UUID,
        allowed_kb_ids: list[uuid.UUID] | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[KnowledgeBase], int]:
        """Return paginated knowledge bases scoped to organization and optional allowed list."""
        filters = [KnowledgeBase.organization_id == organization_id]
        if allowed_kb_ids is not None:
            if not allowed_kb_ids:
                return [], 0
            filters.append(KnowledgeBase.id.in_(allowed_kb_ids))

        total = int(
            self.db.execute(
                select(func.count()).select_from(KnowledgeBase).where(*filters)
            ).scalar_one()
        )
        items = list(
            self.db.execute(
                select(KnowledgeBase)
                .where(*filters)
                .order_by(KnowledgeBase.created_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    def count_documents_by_kb(
        self, organization_id: uuid.UUID, kb_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, int]:
        """Return document counts grouped by knowledge_base_id within organization_id."""
        if not kb_ids:
            return {}
        rows = self.db.execute(
            select(Document.knowledge_base_id, func.count(Document.id))
            .where(
                Document.organization_id == organization_id,
                Document.knowledge_base_id.in_(kb_ids),
            )
            .group_by(Document.knowledge_base_id)
        ).all()
        return {kb_id: int(count) for kb_id, count in rows}

    def list_document_storage_keys(
        self, organization_id: uuid.UUID, knowledge_base_id: uuid.UUID
    ) -> list[str]:
        """Collect all MinIO storage keys under a knowledge base for cleanup on deletion."""
        rows = (
            self.db.execute(
                select(Document.storage_key).where(
                    Document.organization_id == organization_id,
                    Document.knowledge_base_id == knowledge_base_id,
                )
            )
            .scalars()
            .all()
        )
        return list(rows)
