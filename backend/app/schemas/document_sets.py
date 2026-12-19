"""Request and response contracts for Admin Document Sets."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class DocumentSetKBRef(BaseModel):
    """Summary reference of a Knowledge Base attached to a Document Set."""

    id: UUID
    name: str
    document_count: int = 0


class DocumentSetConnectorRef(BaseModel):
    """Summary reference of a Connector Config attached to a Document Set."""

    id: UUID
    name: str
    connector_type: str
    knowledge_base_id: UUID
    last_sync_status: str | None = None
    is_enabled: bool = True


class DocumentSetCreateRequest(BaseModel):
    """Create a curated Document Set grouping Knowledge Bases and Connectors."""

    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    connector_config_ids: list[UUID] = Field(default_factory=list)
    is_public: bool = True
    user_ids: list[UUID] = Field(default_factory=list)
    group_ids: list[UUID] = Field(default_factory=list)


class DocumentSetUpdateRequest(BaseModel):
    """Update a curated Document Set's name, members, or attached sources."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    knowledge_base_ids: list[UUID] | None = None
    connector_config_ids: list[UUID] | None = None
    is_public: bool | None = None
    user_ids: list[UUID] | None = None
    group_ids: list[UUID] | None = None


class DocumentSetSummary(BaseModel):
    """Serialized Document Set returned to admin and workspace selectors."""

    id: UUID
    name: str
    description: str | None = None
    is_public: bool = True
    user_ids: list[UUID] = Field(default_factory=list)
    group_ids: list[UUID] = Field(default_factory=list)
    knowledge_bases: list[DocumentSetKBRef] = Field(default_factory=list)
    connectors: list[DocumentSetConnectorRef] = Field(default_factory=list)
    total_documents: int = 0
    indexed_documents: int = 0
    is_up_to_date: bool = True
    created_at: datetime
    updated_at: datetime
