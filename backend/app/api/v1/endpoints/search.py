"""Standalone semantic document search endpoint (Owned by Member 1)."""

from fastapi import APIRouter, Depends

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_document_search_service,
)
from app.schemas.common import ApiResponse
from app.schemas.search import SemanticSearchRequest, SemanticSearchResponse
from app.services.rag.search import DocumentSearchService

router = APIRouter(prefix="/search", tags=["Search"])


@router.post(
    "",
    response_model=ApiResponse[SemanticSearchResponse],
    summary="Semantic document chunk search",
    description=(
        "Execute permission-aware semantic vector similarity retrieval across indexed "
        "knowledge base chunks without invoking an LLM."
    ),
)
async def semantic_search(
    payload: SemanticSearchRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    search_service: DocumentSearchService = Depends(get_document_search_service),
) -> ApiResponse[SemanticSearchResponse]:
    """Run tenant- and KB-scoped semantic retrieval and return ranked document chunks."""
    result = await search_service.search(tenant=tenant, payload=payload)
    return ApiResponse(success=True, data=result)
