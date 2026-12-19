"""Request and response contracts for AI Agents and agent-bound chat."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class AgentToolDescriptor(BaseModel):
    """Metadata and parameter schema for an authorized built-in agent tool."""

    name: str
    display_name: str
    description: str
    parameters_schema: dict[str, Any] = Field(default_factory=dict)


class AgentCreateRequest(BaseModel):
    """Payload to create a tenant-scoped specialized AI assistant."""

    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    system_prompt: str = Field(..., min_length=1, max_length=16000)
    knowledge_base_ids: list[UUID] = Field(
        default_factory=list,
        description="Knowledge bases scoped to this agent during retrieval.",
    )
    enabled_tools: list[str] = Field(
        default_factory=list,
        description="Authorized tool names enabled for this agent (e.g. calculator).",
    )
    starter_prompts: list[str] = Field(default_factory=list)
    document_set_ids: list[UUID] = Field(default_factory=list)
    skill_ids: list[str] = Field(default_factory=list)
    integration_ids: list[UUID] = Field(default_factory=list)
    is_featured: bool = False
    is_public: bool = True
    display_priority: int = Field(default=100, ge=0, le=10000)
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
    enabled_tools: list[str] | None = Field(default=None)
    starter_prompts: list[str] | None = Field(default=None)
    document_set_ids: list[UUID] | None = Field(default=None)
    skill_ids: list[str] | None = Field(default=None)
    integration_ids: list[UUID] | None = Field(default=None)
    is_featured: bool | None = Field(default=None)
    is_public: bool | None = Field(default=None)
    display_priority: int | None = Field(default=None, ge=0, le=10000)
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
    enabled_tools: list[str] = Field(default_factory=list)
    starter_prompts: list[str] = Field(default_factory=list)
    document_set_ids: list[UUID] = Field(default_factory=list)
    skill_ids: list[str] = Field(default_factory=list)
    integration_ids: list[UUID] = Field(default_factory=list)
    is_featured: bool = False
    is_public: bool = True
    display_priority: int = 100
    model_provider: str | None = None
    model_name: str | None = None
    allow_general_fallback: bool
    is_active: bool
    created_by_user_id: UUID | None = None
    created_at: datetime
    updated_at: datetime


class AgentPrioritiesUpdateRequest(BaseModel):
    """Batch update agent display_priority ordering."""

    priorities: dict[UUID, int] = Field(default_factory=dict)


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
