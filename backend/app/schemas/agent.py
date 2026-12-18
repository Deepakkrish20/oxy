"""Request and response contracts for AI Agents and agent-bound chat."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class AgentCreateRequest(BaseModel):
    """Payload to create a tenant-scoped specialized AI assistant."""

    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    system_prompt: str = Field(..., min_length=1, max_length=16000)
    knowledge_base_ids: list[UUID] = Field(
        default_factory=list,
        description="Knowledge bases scoped to this agent during retrieval.",
    )
    model_provider: str | None = Field(default=None, max_length=80)
    model_name: str | None = Field(default=None, max_length=120)
    allow_general_fallback: bool = Field(
        default=False,
        description="Whether this agent falls back to general LLM output when retrieval is empty.",
    )
    is_active: bool = Field(default=True)


class AgentUpdateRequest(BaseModel):
    """Payload to partially update an AI agent configuration."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    system_prompt: str | None = Field(default=None, min_length=1, max_length=16000)
    knowledge_base_ids: list[UUID] | None = Field(default=None)
    model_provider: str | None = Field(default=None, max_length=80)
    model_name: str | None = Field(default=None, max_length=120)
    allow_general_fallback: bool | None = Field(default=None)
    is_active: bool | None = Field(default=None)


class AgentResponse(BaseModel):
    """Canonical serialized representation of a specialized AI agent."""

    id: UUID
    organization_id: UUID
    name: str
    description: str | None = None
    system_prompt: str
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    model_provider: str | None = None
    model_name: str | None = None
    allow_general_fallback: bool
    is_active: bool
    created_by_user_id: UUID | None = None
    created_at: datetime
    updated_at: datetime


class AgentChatRequest(BaseModel):
    """Chat turn payload bound directly to /api/v1/agents/{agent_id}/chat."""

    conversation_id: UUID | None = Field(default=None)
    message: str = Field(..., min_length=1, max_length=16000)
    knowledge_base_ids: list[UUID] | None = Field(
        default=None,
        description="Optional override subset of knowledge bases; defaults to the agent's KBs.",
    )
    provider: str | None = Field(default=None, max_length=80)
    model: str | None = Field(default=None, max_length=120)
    stream: bool = Field(default=False)
    allow_general_fallback: bool | None = Field(default=None)
