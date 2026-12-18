"""Request and response schemas for external connector discovery and sync."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.documents import DocumentUploadResponse


class ConnectorDescriptor(BaseModel):
    """Metadata describing an available external connector."""

    connector_type: str
    display_name: str
    description: str


class ConnectorSyncRequest(BaseModel):
    """Request to sync external resources into a knowledge base."""

    knowledge_base_id: UUID
    connector_type: str = Field(..., min_length=2, max_length=64)
    config: dict[str, Any] = Field(default_factory=dict)


class ConnectorSyncResponse(BaseModel):
    """Summary of documents synced and queued into MinIO + Celery."""

    connector_type: str
    knowledge_base_id: UUID
    synced_count: int = Field(..., ge=0)
    documents: list[DocumentUploadResponse]
