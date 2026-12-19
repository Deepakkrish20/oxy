"""Knowledge base CRUD service backed by TenantScopedRepository and MinIO cleanup."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.db.models import KnowledgeBase
from app.db.repositories.knowledge_base import KnowledgeBaseRepository
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.knowledge_base import (
    KnowledgeBaseCreateRequest,
    KnowledgeBaseResponse,
    KnowledgeBaseUpdateRequest,
)
from app.services.documents.storage import ObjectStorageInterface


class KnowledgeBaseService:
    """Business logic for organization-scoped knowledge bases."""

    def __init__(self, db: Session, storage: ObjectStorageInterface) -> None:
        self._db = db
        self._storage = storage
        self._repo = KnowledgeBaseRepository(db)

    @staticmethod
    def _to_response(kb: KnowledgeBase, document_count: int = 0) -> KnowledgeBaseResponse:
        return KnowledgeBaseResponse(
            id=kb.id,
            organization_id=kb.organization_id,
            name=kb.name,
            description=kb.description,
            document_count=document_count,
            created_at=kb.created_at,
            updated_at=kb.updated_at,
        )

    def _check_kb_permitted(self, tenant: TenantContext, knowledge_base_id: UUID) -> None:
        if (
            tenant.allowed_knowledge_base_ids is not None
            and knowledge_base_id not in tenant.allowed_knowledge_base_ids
        ):
            raise NotFoundException("Knowledge base not found.")

    def create_knowledge_base(
        self, tenant: TenantContext, payload: KnowledgeBaseCreateRequest
    ) -> KnowledgeBaseResponse:
        """Create a new knowledge base inside the caller's organization."""
        cleaned_name = payload.name.strip()
        if len(cleaned_name) < 2:
            raise BadRequestException("Knowledge base name must be at least 2 characters.")

        if self._repo.get_by_name(tenant.organization_id, cleaned_name) is not None:
            raise ConflictException(f"Knowledge base '{cleaned_name}' already exists.")

        kb = KnowledgeBase(
            organization_id=tenant.organization_id,
            name=cleaned_name,
            description=payload.description.strip() if payload.description else None,
        )
        self._repo.create(kb)
        self._db.commit()
        self._db.refresh(kb)
        return self._to_response(kb, document_count=0)

    def list_knowledge_bases(
        self, tenant: TenantContext, pagination: PaginationParams
    ) -> PaginatedResponse[KnowledgeBaseResponse]:
        """List knowledge bases scoped to the caller's organization and permissions."""
        rows, total = self._repo.list_paginated(
            organization_id=tenant.organization_id,
            allowed_kb_ids=tenant.allowed_knowledge_base_ids,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        counts = self._repo.count_documents_by_kb(tenant.organization_id, [row.id for row in rows])
        return PaginatedResponse(
            items=[self._to_response(row, document_count=counts.get(row.id, 0)) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def get_knowledge_base(
        self, tenant: TenantContext, knowledge_base_id: UUID
    ) -> KnowledgeBaseResponse:
        """Fetch one knowledge base within tenant and permission scope."""
        self._check_kb_permitted(tenant, knowledge_base_id)
        kb = self._repo.get_by_id(tenant.organization_id, knowledge_base_id)
        if kb is None:
            raise NotFoundException("Knowledge base not found.")
        counts = self._repo.count_documents_by_kb(tenant.organization_id, [kb.id])
        return self._to_response(kb, document_count=counts.get(kb.id, 0))

    def update_knowledge_base(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        payload: KnowledgeBaseUpdateRequest,
    ) -> KnowledgeBaseResponse:
        """Update knowledge base name or description with duplicate-name validation."""
        self._check_kb_permitted(tenant, knowledge_base_id)
        kb = self._repo.get_by_id(tenant.organization_id, knowledge_base_id)
        if kb is None:
            raise NotFoundException("Knowledge base not found.")

        if payload.name is None and payload.description is None:
            raise BadRequestException("Provide at least one field ('name' or 'description').")

        if payload.name is not None:
            cleaned_name = payload.name.strip()
            if len(cleaned_name) < 2:
                raise BadRequestException("Knowledge base name must be at least 2 characters.")
            existing = self._repo.get_by_name(tenant.organization_id, cleaned_name)
            if existing is not None and existing.id != kb.id:
                raise ConflictException(f"Knowledge base '{cleaned_name}' already exists.")
            kb.name = cleaned_name

        if payload.description is not None:
            kb.description = payload.description.strip() or None

        kb.updated_at = datetime.now(UTC)
        self._db.commit()
        self._db.refresh(kb)
        counts = self._repo.count_documents_by_kb(tenant.organization_id, [kb.id])
        return self._to_response(kb, document_count=counts.get(kb.id, 0))

    def delete_knowledge_base(self, tenant: TenantContext, knowledge_base_id: UUID) -> None:
        """Delete a knowledge base, its cascaded documents/chunks, and MinIO objects."""
        self._check_kb_permitted(tenant, knowledge_base_id)
        kb = self._repo.get_by_id(tenant.organization_id, knowledge_base_id)
        if kb is None:
            raise NotFoundException("Knowledge base not found.")

        storage_keys = self._repo.list_document_storage_keys(
            tenant.organization_id, knowledge_base_id
        )
        self._repo.delete_by_id(tenant.organization_id, knowledge_base_id)
        self._db.commit()

        for key in storage_keys:
            self._storage.delete_object(key)
