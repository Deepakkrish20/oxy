"""Request and response contracts for Enterprise Document endpoints."""

from datetime import datetime
from typing import Literal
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


class DocumentSummary(BaseModel):
    """Serialized document metadata record."""

    id: UUID
    knowledge_base_id: UUID
    title: str
    content_type: str
    storage_key: str
    status: DocumentStatus
    created_at: datetime
    updated_at: datetime
