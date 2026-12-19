"""Request and response contracts for Knowledge Base management endpoints."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class KnowledgeBaseCreateRequest(BaseModel):
    """Payload to create an organization-scoped knowledge base."""

    name: str = Field(..., min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=2000)


class KnowledgeBaseUpdateRequest(BaseModel):
    """Payload to update an existing knowledge base."""

    name: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=2000)


class KnowledgeBaseResponse(BaseModel):
    """Serialized knowledge base record."""

    id: UUID
    organization_id: UUID
    name: str
    description: str | None = None
    document_count: int = Field(default=0, ge=0)
    created_at: datetime
    updated_at: datetime
