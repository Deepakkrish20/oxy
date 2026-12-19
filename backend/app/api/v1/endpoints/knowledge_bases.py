"""Knowledge base CRUD endpoints backed by TenantScopedRepository (Member 3 & Member 1)."""

from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_knowledge_base_service,
    get_pagination_params,
)
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.knowledge_base import (
    KnowledgeBaseCreateRequest,
    KnowledgeBaseResponse,
    KnowledgeBaseUpdateRequest,
)
from app.services.knowledge_base import KnowledgeBaseService

router = APIRouter(prefix="/knowledge-bases", tags=["Knowledge Bases"])


@router.post(
    "",
    response_model=ApiResponse[KnowledgeBaseResponse],
    summary="Create a knowledge base",
    description="Create a tenant-scoped knowledge base collection.",
)
def create_knowledge_base(
    payload: KnowledgeBaseCreateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    kb_service: KnowledgeBaseService = Depends(get_knowledge_base_service),
) -> ApiResponse[KnowledgeBaseResponse]:
    """Create a new knowledge base inside the authenticated organization."""
    created = kb_service.create_knowledge_base(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message="Knowledge base created.", data=created)


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[KnowledgeBaseResponse]],
    summary="List knowledge bases",
    description="List paginated knowledge bases scoped to the authenticated organization.",
)
def list_knowledge_bases(
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    kb_service: KnowledgeBaseService = Depends(get_knowledge_base_service),
) -> ApiResponse[PaginatedResponse[KnowledgeBaseResponse]]:
    """List tenant- and permission-scoped knowledge bases."""
    page = kb_service.list_knowledge_bases(tenant=tenant, pagination=pagination)
    return ApiResponse(success=True, data=page)


@router.get(
    "/{knowledge_base_id}",
    response_model=ApiResponse[KnowledgeBaseResponse],
    summary="Get a knowledge base",
    description="Fetch one tenant-scoped knowledge base by UUID.",
)
def get_knowledge_base(
    knowledge_base_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    kb_service: KnowledgeBaseService = Depends(get_knowledge_base_service),
) -> ApiResponse[KnowledgeBaseResponse]:
    """Fetch a single knowledge base."""
    kb = kb_service.get_knowledge_base(tenant=tenant, knowledge_base_id=knowledge_base_id)
    return ApiResponse(success=True, data=kb)


@router.patch(
    "/{knowledge_base_id}",
    response_model=ApiResponse[KnowledgeBaseResponse],
    summary="Update a knowledge base",
    description="Update name or description of a tenant-scoped knowledge base.",
)
def update_knowledge_base(
    knowledge_base_id: UUID,
    payload: KnowledgeBaseUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    kb_service: KnowledgeBaseService = Depends(get_knowledge_base_service),
) -> ApiResponse[KnowledgeBaseResponse]:
    """Partially update an existing knowledge base."""
    updated = kb_service.update_knowledge_base(
        tenant=tenant,
        knowledge_base_id=knowledge_base_id,
        payload=payload,
    )
    return ApiResponse(success=True, message="Knowledge base updated.", data=updated)


@router.delete(
    "/{knowledge_base_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete a knowledge base",
    description=(
        "Delete a knowledge base, cascade-delete its documents and chunks, and remove MinIO files."
    ),
)
def delete_knowledge_base(
    knowledge_base_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    kb_service: KnowledgeBaseService = Depends(get_knowledge_base_service),
) -> ApiResponse[dict[str, str]]:
    """Delete a knowledge base and clean up its stored documents."""
    kb_service.delete_knowledge_base(tenant=tenant, knowledge_base_id=knowledge_base_id)
    return ApiResponse(
        success=True,
        data={"id": str(knowledge_base_id), "status": "deleted"},
    )
