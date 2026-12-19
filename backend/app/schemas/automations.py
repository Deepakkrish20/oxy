"""Request and response contracts for Scheduled Automations."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class AutomationCreateRequest(BaseModel):
    """Create a recurring scheduled AI prompt or briefing."""

    name: str = Field(..., min_length=1, max_length=255)
    prompt: str = Field(..., min_length=2, max_length=8000)
    agent_id: UUID | None = None
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    deep_research: bool = False
    interval_minutes: int = Field(default=1440, ge=5, le=43200)
    is_enabled: bool = True


class AutomationUpdateRequest(BaseModel):
    """Partially update a scheduled automation's prompt, schedule, or status."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    prompt: str | None = Field(default=None, min_length=2, max_length=8000)
    agent_id: UUID | None = None
    knowledge_base_ids: list[UUID] | None = None
    deep_research: bool | None = None
    interval_minutes: int | None = Field(default=None, ge=5, le=43200)
    is_enabled: bool | None = None


class AutomationSummary(BaseModel):
    """Serialized scheduled automation paired with last execution telemetry."""

    id: UUID
    name: str
    prompt: str
    agent_id: UUID | None = None
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    deep_research: bool = False
    interval_minutes: int
    is_enabled: bool
    last_run_at: datetime | None = None
    next_run_at: datetime | None = None
    last_status: str | None = None
    last_output_summary: str | None = None
    last_conversation_id: UUID | None = None
    last_error: str | None = None
    created_at: datetime
    updated_at: datetime
