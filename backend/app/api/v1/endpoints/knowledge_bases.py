"""Knowledge base API contract routes (Implementation owned by Member 3 & Member 1)."""

from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.dependencies import get_pagination_params
from app.core.exceptions import NotImplementedException
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.knowledge_base import (
    KnowledgeBaseCreateRequest,
    KnowledgeBaseResponse,
    KnowledgeBaseUpdateRequest,
)

router = APIRouter(prefix="/knowledge-bases", tags=["Knowledge Bases"])


@router.post(
    "",
    response_model=ApiResponse[KnowledgeBaseResponse],
    summary="Create a knowledge base",
    description="Contract endpoint creating a tenant-scoped knowledge base collection.",
)
def create_knowledge_base(
    _payload: KnowledgeBaseCreateRequest,
) -> ApiResponse[KnowledgeBaseResponse]:
    """Validate knowledge base creation payload; persistence deferred to feature phase."""
    raise NotImplementedException("Knowledge base creation is not yet implemented.")


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[KnowledgeBaseResponse]],
    summary="List knowledge bases",
    description="Contract endpoint listing paginated knowledge bases in the current organization.",
)
def list_knowledge_bases(
    _pagination: PaginationParams = Depends(get_pagination_params),
) -> ApiResponse[PaginatedResponse[KnowledgeBaseResponse]]:
    """Validate pagination; listing logic deferred to feature phase."""
    raise NotImplementedException("Knowledge base listing is not yet implemented.")


@router.get(
    "/{knowledge_base_id}",
    response_model=ApiResponse[KnowledgeBaseResponse],
    summary="Get a knowledge base",
    description="Contract endpoint fetching a single tenant-scoped knowledge base by UUID.",
)
def get_knowledge_base(_knowledge_base_id: UUID) -> ApiResponse[KnowledgeBaseResponse]:
    """Validate knowledge base UUID; lookup logic deferred to feature phase."""
    raise NotImplementedException("Knowledge base retrieval is not yet implemented.")


@router.patch(
    "/{knowledge_base_id}",
    response_model=ApiResponse[KnowledgeBaseResponse],
    summary="Update a knowledge base",
    description="Contract endpoint updating name or description of a knowledge base.",
)
def update_knowledge_base(
    _knowledge_base_id: UUID,
    _payload: KnowledgeBaseUpdateRequest,
) -> ApiResponse[KnowledgeBaseResponse]:
    """Validate knowledge base update payload; persistence deferred to feature phase."""
    raise NotImplementedException("Knowledge base update is not yet implemented.")
