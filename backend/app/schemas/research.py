"""Schemas for Deep Research Subagent Orchestrator, Sandbox Execution, and Artifacts."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.chat import ChatCitation


class CodeExecuteRequest(BaseModel):
    """Execute a bounded Python snippet inside the AST-checked CUBE sandbox."""

    code: str = Field(..., min_length=1, max_length=8000)
    timeout_seconds: float = Field(default=5.0, ge=0.5, le=15.0)


class CodeExecuteResponse(BaseModel):
    """Structured execution telemetry from the CUBE Python sandbox."""

    success: bool
    exit_code: int
    stdout: str
    stderr: str
    duration_ms: int
    blocked_reason: str | None = None


class SandboxStatusResponse(BaseModel):
    """Admin health & guardrails overview for the local code execution sandbox."""

    enabled: bool = True
    runtime: str
    timeout_seconds: float
    max_code_chars: int
    max_output_chars: int
    isolation_mode: str = "subprocess_ast_isolated"
    blocked_modules: list[str] = Field(default_factory=list)


class ResearchSubagentFinding(BaseModel):
    """One subagent research branch completed during Deep Research."""

    id: str
    task: str
    status: Literal["completed", "empty", "failed"] = "completed"
    summary: str
    chunks_retrieved: int = 0
    duration_ms: int = 0
    citations: list[ChatCitation] = Field(default_factory=list)


class DeepResearchRequest(BaseModel):
    """Standalone multi-step Deep Research query request."""

    query: str = Field(..., min_length=2, max_length=8000)
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    max_subagents: int = Field(default=3, ge=1, le=4)
    provider: str | None = None
    model: str | None = None
    allow_general_fallback: bool = False


class DeepResearchReportResponse(BaseModel):
    """Complete multi-stage Deep Research plan, subagent findings, and report."""

    query: str
    plan_markdown: str
    report_markdown: str
    grounded: bool
    subagents: list[ResearchSubagentFinding] = Field(default_factory=list)
    citations: list[ChatCitation] = Field(default_factory=list)
    provider: str
    model: str
    duration_ms: int


class MessageArtifactDetail(BaseModel):
    """Extracted code/HTML/SVG/Markdown artifact resolved from an owned chat message."""

    message_id: UUID
    conversation_id: UUID
    artifact_index: int
    title: str
    language: str
    code: str
    line_count: int
    created_at: datetime
    metadata: dict[str, Any] = Field(default_factory=dict)
