"""Pydantic request and response schemas for User Projects and Project Files."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.chat import ConversationSummary


class ProjectCreateRequest(BaseModel):
    """Payload to create a new workspace project folder."""

    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    instructions: str | None = Field(default=None, max_length=12000)


class ProjectUpdateRequest(BaseModel):
    """Partial update to rename or adjust instructions on an owned project."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    instructions: str | None = Field(default=None, max_length=12000)


class ProjectReorderRequest(BaseModel):
    """Persist explicit display order of owned project folders."""

    project_ids: list[UUID] = Field(..., min_length=1)


class ProjectAttachFileRequest(BaseModel):
    """Link an existing indexed Document into a project."""

    document_id: UUID


class ProjectFileItem(BaseModel):
    """Document attached to a workspace project."""

    id: UUID
    document_id: UUID
    knowledge_base_id: UUID
    title: str
    content_type: str
    status: str
    file_size_bytes: int | None = None
    chunk_count: int = 0
    created_at: datetime


class ProjectSummary(BaseModel):
    """Sidebar and list summary of a workspace project."""

    id: UUID
    name: str
    description: str | None = None
    instructions: str | None = None
    display_order: int = 0
    conversation_count: int = 0
    file_count: int = 0
    conversations: list[ConversationSummary] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ProjectDetailResponse(BaseModel):
    """Full workspace project detail view including instructions, files, and chats."""

    project: ProjectSummary
    files: list[ProjectFileItem] = Field(default_factory=list)
