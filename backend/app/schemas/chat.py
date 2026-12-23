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
    project_id: UUID | None = Field(
        default=None,
        description="Optional user project UUID to inherit instructions and files.",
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
    temperature: float = Field(
        default=0.2,
        ge=0.0,
        le=2.0,
        description="Sampling temperature override for generation.",
    )
    reasoning_effort: Literal["low", "medium", "high"] | None = Field(
        default=None,
        description="Optional analytical reasoning depth override.",
    )
    skill_slug: str | None = Field(
        default=None,
        max_length=64,
        description="Optional slash-skill slug invoked from the composer.",
    )
    attachments: list[dict[str, Any]] = Field(
        default_factory=list,
        description="Inline paste tiles or contextual text attachments supplied with the prompt.",
    )
    stream: bool = Field(default=False, description="Request SSE streaming token delivery.")
    deep_research: bool = Field(
        default=False,
        description="Enable multi-step Deep Research planner + parallel subagent orchestrator.",
    )
    internal_search_enabled: bool = Field(
        default=True,
        description="Include internal workspace Knowledge Base retrieval during this turn.",
    )
    web_search_enabled: bool = Field(
        default=False,
        description="Run live web search and include web citations in this turn.",
    )
    code_interpreter_enabled: bool = Field(
        default=False,
        description="Expose the safe Python Code Sandbox tool directly to this turn.",
    )
    image_generation_enabled: bool = Field(
        default=False,
        description="Invoke the workspace Image Generation provider for this prompt.",
    )
    integration_ids: list[UUID] = Field(
        default_factory=list,
        description="Optional ActionIntegration UUIDs toggled from the composer actions menu.",
    )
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
    document_title: str | None = None
    content_type: str | None = None
    source_type: str = "file"
    source_url: str | None = None
    updated_at: datetime | None = None


class ChatMessageResponse(BaseModel):
    """Canonical serialized chat turn returned to clients."""

    id: UUID
    conversation_id: UUID
    parent_message_id: UUID | None = None
    role: Literal["system", "user", "assistant", "tool"]
    content: str
    sequence_number: int = Field(..., ge=1)
    version_index: int = Field(default=1, ge=1)
    version_count: int = Field(default=1, ge=1)
    sibling_ids: list[UUID] = Field(default_factory=list)
    citations: list[ChatCitation] = Field(default_factory=list)
    grounded: bool = False
    feedback: Literal["up", "down"] | None = None
    feedback_comment: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class ConversationSummary(BaseModel):
    """Lightweight conversation metadata for sidebar listing."""

    id: UUID
    agent_id: UUID | None = None
    project_id: UUID | None = None
    title: str
    model_provider: str | None = None
    model_name: str | None = None
    is_pinned: bool = False
    is_archived: bool
    created_at: datetime
    updated_at: datetime


class ConversationUpdateRequest(BaseModel):
    """Partial update to rename, pin/unpin, or archive/unarchive an owned conversation."""

    title: str | None = Field(default=None, min_length=1, max_length=255)
    is_pinned: bool | None = Field(default=None)
    is_archived: bool | None = Field(default=None)


class MessageFeedbackRequest(BaseModel):
    """User quality feedback payload on an assistant reply."""

    feedback: Literal["up", "down"] | None = Field(
        default=None,
        description="Set 'up', 'down', or null to clear feedback.",
    )
    feedback_comment: str | None = Field(default=None, max_length=1000)


class ChatRegenerateRequest(BaseModel):
    """Optional retrieval/provider overrides when regenerating the latest reply."""

    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    agent_id: UUID | None = Field(default=None)
    provider: str | None = Field(default=None, max_length=80)
    model: str | None = Field(default=None, max_length=120)
    temperature: float = Field(default=0.2, ge=0.0, le=2.0)
    reasoning_effort: Literal["low", "medium", "high"] | None = Field(default=None)
    stream: bool = Field(default=False)
    allow_general_fallback: bool = Field(default=False)


class MessageEditRequest(BaseModel):
    """Payload to edit an existing user message into a new conversation branch."""

    content: str = Field(..., min_length=1, max_length=16000)
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    agent_id: UUID | None = Field(default=None)
    provider: str | None = Field(default=None, max_length=80)
    model: str | None = Field(default=None, max_length=120)
    temperature: float = Field(default=0.2, ge=0.0, le=2.0)
    reasoning_effort: Literal["low", "medium", "high"] | None = Field(default=None)
    skill_slug: str | None = Field(default=None, max_length=64)
    stream: bool = Field(default=False)
    allow_general_fallback: bool = Field(default=False)


class ConversationCompactResponse(BaseModel):
    """Summary metrics returned after compacting conversation context."""

    conversation_id: UUID
    compacted_messages: int = Field(..., ge=0)
    summary: str
    saved_tokens_estimate: int = Field(..., ge=0)


class SkillCatalogItem(BaseModel):
    """Composer slash-command skill item."""

    slug: str
    name: str
    description: str
    prompt_prefix: str
    category: str
