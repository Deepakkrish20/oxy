"""Admin & workspace CRUD endpoints for Document Sets."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_db_session,
    get_pagination_params,
    require_admin,
)
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.document_sets import (
    DocumentSetCreateRequest,
    DocumentSetSummary,
    DocumentSetUpdateRequest,
)
from app.services.documents.document_set_service import DocumentSetService

router = APIRouter(prefix="/document-sets", tags=["Document Sets"])


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[DocumentSetSummary]],
    summary="List document sets",
)
def list_document_sets(
    q: str | None = Query(default=None, max_length=120),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[PaginatedResponse[DocumentSetSummary]]:
    """Return curated document sets scoped to the organization."""
    page = DocumentSetService(db).list_sets(tenant=tenant, pagination=pagination, search_query=q)
    return ApiResponse(success=True, data=page)


@router.get(
    "/{set_id}",
    response_model=ApiResponse[DocumentSetSummary],
    summary="Get document set details",
)
def get_document_set(
    set_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[DocumentSetSummary]:
    """Fetch one document set by ID within organization scope."""
    item = DocumentSetService(db).get_set(tenant=tenant, set_id=set_id)
    return ApiResponse(success=True, data=item)


@router.post(
    "",
    response_model=ApiResponse[DocumentSetSummary],
    summary="Create document set",
)
def create_document_set(
    payload: DocumentSetCreateRequest,
    tenant: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[DocumentSetSummary]:
    """Create a curated Document Set attaching Knowledge Bases and Connectors."""
    item = DocumentSetService(db).create_set(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message=f"Document set '{item.name}' created.", data=item)


@router.patch(
    "/{set_id}",
    response_model=ApiResponse[DocumentSetSummary],
    summary="Update document set",
)
def update_document_set(
    set_id: UUID,
    payload: DocumentSetUpdateRequest,
    tenant: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[DocumentSetSummary]:
    """Update attached sources, name, description, or visibility for a Document Set."""
    item = DocumentSetService(db).update_set(tenant=tenant, set_id=set_id, payload=payload)
    return ApiResponse(success=True, message=f"Document set '{item.name}' updated.", data=item)


@router.delete(
    "/{set_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete document set",
)
def delete_document_set(
    set_id: UUID,
    tenant: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[dict[str, str]]:
    """Delete a curated Document Set without deleting underlying documents."""
    DocumentSetService(db).delete_set(tenant=tenant, set_id=set_id)
    return ApiResponse(
        success=True,
        message="Document set deleted.",
        data={"id": str(set_id), "status": "deleted"},
    )
