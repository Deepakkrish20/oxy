"""Schemas for Workspace Usage Analytics, Personal Usage, and Spending Rate Limits."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

BudgetPeriod = Literal["daily", "weekly", "monthly"]


class GroupLimitItem(BaseModel):
    """Token/cost cap configured for a specific UserGroup."""

    group_id: UUID
    group_name: str = ""
    enabled: bool = False
    limit_usd: float = Field(default=50.0, ge=0.0, le=1000000.0)
    token_limit: int = Field(default=500000, ge=0, le=1000000000)
    period: BudgetPeriod = "monthly"
    spent_usd: float = 0.0
    used_tokens: int = 0


class LimitRule(BaseModel):
    """Workspace-wide shared pool or per-user default spending cap."""

    enabled: bool = False
    limit_usd: float = Field(default=100.0, ge=0.0, le=1000000.0)
    token_limit: int = Field(default=2000000, ge=0, le=1000000000)
    period: BudgetPeriod = "monthly"
    spent_usd: float = 0.0
    used_tokens: int = 0


class SpendingLimitsConfig(BaseModel):
    """Complete spending & token budget configuration across workspace, per-user, and groups."""

    enforce_limits: bool = False
    workspace_pool: LimitRule = Field(default_factory=LimitRule)
    per_user_default: LimitRule = Field(
        default_factory=lambda: LimitRule(limit_usd=25.0, token_limit=250000)
    )
    group_limits: list[GroupLimitItem] = Field(default_factory=list)


class SpendingLimitsUpdateRequest(BaseModel):
    """Update workspace, per-user, and group spending rate limits."""

    enforce_limits: bool = False
    workspace_pool: LimitRule
    per_user_default: LimitRule
    group_limits: list[GroupLimitItem] = Field(default_factory=list)


class DailyUsagePoint(BaseModel):
    """Daily aggregated activity metrics across chat turns, tokens, feedback, and cost."""

    date: str
    messages: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float = 0.0
    thumbs_up: int = 0
    thumbs_down: int = 0


class AgentUsageMetric(BaseModel):
    """Message & token breakdown per specialized Agent."""

    agent_id: str | None = None
    agent_name: str
    messages: int = 0
    total_tokens: int = 0


class UserUsageRow(BaseModel):
    """Per-user consumption row shown in Admin Usage & Personal Usage."""

    user_id: UUID
    email: str
    full_name: str
    messages: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float = 0.0


class UsageAnalyticsResponse(BaseModel):
    """Workspace-wide or personal usage report over the selected rolling window."""

    days: int
    total_messages: int = 0
    total_conversations: int = 0
    active_users: int = 0
    total_prompt_tokens: int = 0
    total_completion_tokens: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float = 0.0
    thumbs_up: int = 0
    thumbs_down: int = 0
    daily_series: list[DailyUsagePoint] = Field(default_factory=list)
    by_agent: list[AgentUsageMetric] = Field(default_factory=list)
    by_user: list[UserUsageRow] = Field(default_factory=list)
