"""Request and response contracts for AI Chat and Conversation endpoints."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field


class ChatQueryRequest(BaseModel):
    """Client payload to submit a RAG-assisted or direct LLM chat turn."""

    conversation_id: UUID | None = Field(
        default=None,
        description="Existing conversation UUID; omit to start a new conversation.",
    )
    agent_id: UUID | None = Field(
        default=None,
        description="Optional specialized AI agent UUID to apply system prompt and KB scope.",
    )
    knowledge_base_ids: list[UUID] = Field(
        default_factory=list,
        description="Optional knowledge base UUIDs to scope retrieval.",
    )
    message: str = Field(..., min_length=1, max_length=16000, description="User prompt text.")
    provider: str | None = Field(
        default=None,
        max_length=80,
        description="Optional LLM provider override (e.g. 'ollama').",
    )
    model: str | None = Field(
        default=None,
        max_length=120,
        description="Optional model identifier override.",
    )
    stream: bool = Field(default=False, description="Request SSE streaming token delivery.")
    allow_general_fallback: bool = Field(
        default=False,
        description=(
            "When true and no documents match retrieval, answer via general ungrounded LLM "
            "(citations remain empty and grounded remains false)."
        ),
    )


class ChatCitation(BaseModel):
    """Source chunk reference attached to an assistant reply."""

    document_id: UUID
    knowledge_base_id: UUID
    chunk_index: int = Field(..., ge=0)
    score: float
    snippet: str


class ChatMessageResponse(BaseModel):
    """Canonical serialized chat turn returned to clients."""

    id: UUID
    conversation_id: UUID
    role: Literal["system", "user", "assistant", "tool"]
    content: str
    sequence_number: int = Field(..., ge=1)
    citations: list[ChatCitation] = Field(default_factory=list)
    grounded: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class ConversationSummary(BaseModel):
    """Lightweight conversation metadata for sidebar listing."""

    id: UUID
    agent_id: UUID | None = None
    title: str
    model_provider: str | None = None
    model_name: str | None = None
    is_archived: bool
    created_at: datetime
    updated_at: datetime
