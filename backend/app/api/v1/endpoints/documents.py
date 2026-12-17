"""Document management API contract routes (Implementation owned by Member 3)."""

from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.dependencies import get_pagination_params
from app.core.exceptions import NotImplementedException
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.documents import (
    DocumentSummary,
    DocumentUploadInitRequest,
    DocumentUploadResponse,
)

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=ApiResponse[DocumentUploadResponse],
    summary="Register or upload a document",
    description="Contract endpoint for MinIO upload and asynchronous Celery ingestion.",
)
def upload_document(_payload: DocumentUploadInitRequest) -> ApiResponse[DocumentUploadResponse]:
    """Validate document metadata contract; MinIO/Celery workflow owned by Member 3."""
    raise NotImplementedException("Document upload workflow is not yet implemented.")


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[DocumentSummary]],
    summary="List documents",
    description="Contract endpoint listing documents scoped to the current organization.",
)
def list_documents(
    _knowledge_base_id: UUID | None = None,
    _pagination: PaginationParams = Depends(get_pagination_params),
) -> ApiResponse[PaginatedResponse[DocumentSummary]]:
    """Validate filters and pagination; query logic owned by Member 3."""
    raise NotImplementedException("Document listing is not yet implemented.")


@router.get(
    "/{document_id}",
    response_model=ApiResponse[DocumentSummary],
    summary="Get document details",
    description="Contract endpoint returning metadata and ingestion status for one document.",
)
def get_document(_document_id: UUID) -> ApiResponse[DocumentSummary]:
    """Validate document UUID; retrieval logic owned by Member 3."""
    raise NotImplementedException("Document detail lookup is not yet implemented.")


@router.delete(
    "/{document_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete a document",
    description="Contract endpoint removing document metadata, chunks, and MinIO object.",
)
def delete_document(_document_id: UUID) -> ApiResponse[dict[str, str]]:
    """Validate document UUID; deletion logic owned by Member 3."""
    raise NotImplementedException("Document deletion is not yet implemented.")
