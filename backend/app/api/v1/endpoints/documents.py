"""Document upload, batch ingestion, re-index, chunk preview, download, and deletion APIs."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import Response

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_document_service,
    get_pagination_params,
    require_admin,
)
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.documents import (
    BulkReindexRequest,
    BulkReindexResponse,
    DocumentBatchUploadResponse,
    DocumentChunkPreview,
    DocumentStatus,
    DocumentSummary,
    DocumentUpdateRequest,
    DocumentUploadResponse,
)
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
    deduplicate: bool = Form(default=False),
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
        deduplicate=deduplicate,
    )
    msg = (
        "Identical document already exists in this Knowledge Base."
        if result.deduplicated
        else "Document uploaded and queued for ingestion."
    )
    return ApiResponse(success=True, message=msg, data=result)


@router.post(
    "/upload-batch",
    response_model=ApiResponse[DocumentBatchUploadResponse],
    summary="Batch upload multiple documents",
    description="Upload multiple files into a Knowledge Base, reporting per-file ingestion status.",
)
async def upload_documents_batch(
    knowledge_base_id: UUID = Form(...),
    files: list[UploadFile] = File(...),
    deduplicate: bool = Form(default=False),
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[DocumentBatchUploadResponse]:
    """Handle multi-file multipart upload cleanly."""
    buffered_files: list[tuple[str, str, bytes]] = []
    for item in files:
        raw_bytes = await item.read()
        buffered_files.append(
            (
                item.filename or "",
                item.content_type or "application/octet-stream",
                raw_bytes,
            )
        )

    result = document_service.upload_batch(
        tenant=tenant,
        knowledge_base_id=knowledge_base_id,
        files=buffered_files,
        deduplicate=deduplicate,
    )
    return ApiResponse(
        success=True,
        message=f"Batch processed: {result.succeeded} succeeded, {result.failed} failed.",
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
    status: DocumentStatus | None = Query(default=None),
    visibility: Literal["all", "visible", "hidden"] = Query(default="all"),
    q: str | None = Query(default=None, max_length=120),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[PaginatedResponse[DocumentSummary]]:
    """List tenant-scoped documents with optional KB, status, visibility, and search filters."""
    page = document_service.list_documents(
        tenant=tenant,
        pagination=pagination,
        knowledge_base_id=knowledge_base_id,
        status=status,
        search_query=q,
        visibility=visibility,
    )
    return ApiResponse(success=True, data=page)


@router.post(
    "/reindex-all",
    response_model=ApiResponse[BulkReindexResponse],
    summary="Re-index workspace documents",
    description="Purge stale chunks and dispatch fresh Celery indexing jobs across documents.",
)
def reindex_all_documents(
    payload: BulkReindexRequest,
    tenant: TenantContext = Depends(require_admin),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[BulkReindexResponse]:
    """Queue bulk document re-indexing scoped cleanly to tenant Knowledge Bases."""
    result = document_service.reindex_all(tenant=tenant, payload=payload)
    return ApiResponse(
        success=True,
        message=f"Queued {result.queued_count} document(s) for re-indexing.",
        data=result,
    )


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


@router.patch(
    "/{document_id}",
    response_model=ApiResponse[DocumentSummary],
    summary="Update document metadata",
    description="Rename a document or reassign it (and its indexed chunks) to another KB.",
)
def update_document(
    document_id: UUID,
    payload: DocumentUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[DocumentSummary]:
    """Rename or move an owned document."""
    updated = document_service.update_document(
        tenant=tenant, document_id=document_id, payload=payload
    )
    return ApiResponse(success=True, data=updated)


@router.post(
    "/{document_id}/reindex",
    response_model=ApiResponse[DocumentUploadResponse],
    summary="Re-index a document",
    description="Purge stale chunks and dispatch a fresh Celery background indexing job.",
)
def reindex_document(
    document_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[DocumentUploadResponse]:
    """Trigger re-parsing and re-embedding for an existing document."""
    result = document_service.reindex_document(tenant=tenant, document_id=document_id)
    return ApiResponse(
        success=True,
        message="Document queued for re-indexing.",
        data=result,
    )


@router.get(
    "/{document_id}/chunks",
    response_model=ApiResponse[PaginatedResponse[DocumentChunkPreview]],
    summary="Inspect document chunks",
    description="Return paginated extracted text chunks and metadata for a document.",
)
def list_document_chunks(
    document_id: UUID,
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> ApiResponse[PaginatedResponse[DocumentChunkPreview]]:
    """Inspect indexed text chunks of an owned document."""
    page = document_service.list_document_chunks(
        tenant=tenant,
        document_id=document_id,
        pagination=pagination,
    )
    return ApiResponse(success=True, data=page)


@router.get(
    "/{document_id}/download",
    summary="Download original document",
    description="Stream original uploaded bytes directly from MinIO object storage.",
)
def download_document(
    document_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    document_service: DocumentService = Depends(get_document_service),
) -> Response:
    """Download original raw file for an owned document."""
    filename, content_type, raw_bytes = document_service.download_document(
        tenant=tenant,
        document_id=document_id,
    )
    safe_disposition = filename.replace('"', "")
    return Response(
        content=raw_bytes,
        media_type=content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_disposition}"',
        },
    )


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
