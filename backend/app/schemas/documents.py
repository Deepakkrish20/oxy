"""Request and response contracts for Enterprise Document endpoints."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

DocumentStatus = Literal["pending", "processing", "indexed", "failed"]


class DocumentUploadInitRequest(BaseModel):
    """Metadata validation contract accompanying a document upload."""

    knowledge_base_id: UUID
    title: str = Field(..., min_length=1, max_length=512)
    content_type: str = Field(..., min_length=3, max_length=255)


class DocumentUploadResponse(BaseModel):
    """Response returned when a document is persisted to MinIO and queued for ingestion."""

    document_id: UUID
    knowledge_base_id: UUID
    storage_key: str
    status: DocumentStatus
    task_id: str | None = None
    deduplicated: bool = False
    file_size_bytes: int | None = None
    content_sha256: str | None = None


class DocumentBatchUploadItem(BaseModel):
    """Per-file outcome inside a batch upload request."""

    filename: str
    success: bool
    document: DocumentUploadResponse | None = None
    error: str | None = None


class DocumentBatchUploadResponse(BaseModel):
    """Aggregate result of a multi-file document upload."""

    knowledge_base_id: UUID
    total_files: int
    succeeded: int
    failed: int
    items: list[DocumentBatchUploadItem]


class DocumentUpdateRequest(BaseModel):
    """Partial update to rename, move, boost/deboost, or hide a document."""

    title: str | None = Field(default=None, min_length=1, max_length=512)
    knowledge_base_id: UUID | None = Field(default=None)
    boost: int | None = Field(default=None, ge=-10, le=10)
    is_hidden: bool | None = None


class BulkReindexRequest(BaseModel):
    """Request to queue workspace or KB-scoped document re-indexing."""

    knowledge_base_id: UUID | None = None
    include_indexed: bool = True
    failed_only: bool = False


class BulkReindexResponse(BaseModel):
    """Telemetry summary returned when queueing a bulk re-index batch."""

    queued_count: int
    document_ids: list[UUID]
    status: str = "queued"


class DocumentSummary(BaseModel):
    """Serialized document metadata record."""

    id: UUID
    knowledge_base_id: UUID
    title: str
    content_type: str
    storage_key: str
    status: DocumentStatus
    file_size_bytes: int | None = None
    chunk_count: int = 0
    boost: int = 0
    is_hidden: bool = False
    content_sha256: str | None = None
    error_message: str | None = None
    created_at: datetime
    updated_at: datetime


class DocumentChunkPreview(BaseModel):
    """Extracted chunk preview returned by the document inspection endpoint."""

    id: UUID
    chunk_index: int
    content: str
    metadata: dict[str, Any] = Field(default_factory=dict)
    embedding_model: str | None = None
