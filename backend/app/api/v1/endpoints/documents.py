"""Document upload, listing, retrieval, and deletion endpoints (Member 3)."""

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_document_service,
    get_pagination_params,
)
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.documents import DocumentSummary, DocumentUploadResponse
from app.services.documents import DocumentService

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=ApiResponse[DocumentUploadResponse],
    summary="Upload a document",
    description=(
        "Accept multipart/form-data file upload, store raw bytes in MinIO, create a pending "
        "Document record, and dispatch an asynchronous Celery ingestion job."
    ),
)
async def upload_document(
    knowledge_base_id: UUID = Form(...),
    file: UploadFile = File(...),
    title: str | None = Form(default=None, max_length=512),
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[DocumentUploadResponse]:
    """Handle multipart document upload and trigger background indexing."""
    raw_bytes = await file.read()
    result = document_service.upload_document(
        tenant=tenant,
        knowledge_base_id=knowledge_base_id,
        filename=file.filename or "",
        content_type=file.content_type or "application/octet-stream",
        data=raw_bytes,
        title=title,
    )
    return ApiResponse(
        success=True,
        message="Document uploaded and queued for ingestion.",
        data=result,
    )


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[DocumentSummary]],
    summary="List documents",
    description="Return paginated documents scoped to the authenticated user's organization.",
)
def list_documents(
    knowledge_base_id: UUID | None = Query(default=None),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[PaginatedResponse[DocumentSummary]]:
    """List tenant-scoped documents with optional knowledge_base_id filtering."""
    page = document_service.list_documents(
        tenant=tenant,
        pagination=pagination,
        knowledge_base_id=knowledge_base_id,
    )
    return ApiResponse(success=True, data=page)


@router.get(
    "/{document_id}",
    response_model=ApiResponse[DocumentSummary],
    summary="Get document details",
    description="Return metadata and ingestion status for a single document.",
)
def get_document(
    document_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[DocumentSummary]:
    """Fetch one tenant-scoped document."""
    doc = document_service.get_document(tenant=tenant, document_id=document_id)
    return ApiResponse(success=True, data=doc)


@router.delete(
    "/{document_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete a document",
    description="Delete a document record, cascade-delete its chunks, and remove its MinIO object.",
)
def delete_document(
    document_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[dict[str, str]]:
    """Delete a tenant-scoped document and its object storage artifact."""
    document_service.delete_document(tenant=tenant, document_id=document_id)
    return ApiResponse(
        success=True,
        data={"id": str(document_id), "status": "deleted"},
    )
