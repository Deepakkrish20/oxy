"""Endpoints for Deep Research Subagent Orchestrator, Sandbox Execution, and Artifacts."""

import re
import sys
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_db_session,
    get_retrieval_service,
    require_admin,
)
from app.core.config import get_settings
from app.core.exceptions import ForbiddenException, NotFoundException
from app.db.repositories.chat import ConversationRepository, MessageRepository
from app.schemas.common import ApiResponse
from app.schemas.research import (
    CodeExecuteRequest,
    CodeExecuteResponse,
    DeepResearchReportResponse,
    DeepResearchRequest,
    MessageArtifactDetail,
    SandboxStatusResponse,
)
from app.services.agents.python_sandbox import (
    _BLOCKED_IMPORTS,
    DEFAULT_TIMEOUT_SECONDS,
    MAX_CODE_CHARS,
    MAX_OUTPUT_CHARS,
    execute_python_sandbox,
)
from app.services.llm.config_service import LLMProviderConfigService
from app.services.rag.orchestrator import RetrievalService
from app.services.rag.permissions import RetrievalPermissions
from app.services.rag.vector_store import verify_kb_scope
from app.services.research.deep_research_orchestrator import DeepResearchOrchestrator

router = APIRouter(tags=["Research & Sandbox"])

_FENCE_RE = re.compile(r"```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```")


@router.post(
    "/research/execute-code",
    response_model=ApiResponse[CodeExecuteResponse],
    summary="Execute Python inside the AST-checked CUBE sandbox",
)
def run_python_code_sandbox(
    payload: CodeExecuteRequest,
    _tenant: TenantContext = Depends(get_current_tenant_context),
) -> ApiResponse[CodeExecuteResponse]:
    """Run constrained data/math Python snippet inside a temporary subprocess."""
    res = execute_python_sandbox(payload.code, timeout_seconds=payload.timeout_seconds)
    return ApiResponse(
        success=res.success,
        message=None if res.success else (res.blocked_reason or "Execution failed"),
        data=CodeExecuteResponse(
            success=res.success,
            exit_code=res.exit_code,
            stdout=res.stdout,
            stderr=res.stderr,
            duration_ms=res.duration_ms,
            blocked_reason=res.blocked_reason,
        ),
    )


@router.get(
    "/admin/sandbox-status",
    response_model=ApiResponse[SandboxStatusResponse],
    summary="Inspect Python code execution sandbox telemetry and policy",
)
def get_sandbox_status(
    _admin: TenantContext = Depends(require_admin),
) -> ApiResponse[SandboxStatusResponse]:
    """Return runtime status, timeout bounds, and blocked module policy for Admin Sandbox."""
    return ApiResponse(
        success=True,
        data=SandboxStatusResponse(
            enabled=True,
            runtime=f"Python {sys.version.split()[0]} ({sys.platform})",
            timeout_seconds=DEFAULT_TIMEOUT_SECONDS,
            max_code_chars=MAX_CODE_CHARS,
            max_output_chars=MAX_OUTPUT_CHARS,
            isolation_mode="subprocess_ast_isolated",
            blocked_modules=sorted(_BLOCKED_IMPORTS),
        ),
    )


@router.post(
    "/research/run",
    response_model=ApiResponse[DeepResearchReportResponse],
    summary="Run multi-agent Deep Research report",
)
async def run_deep_research(
    payload: DeepResearchRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
    retrieval: RetrievalService = Depends(get_retrieval_service),
) -> ApiResponse[DeepResearchReportResponse]:
    """Decompose query into parallel research tracks and synthesize a cited report."""
    settings = get_settings()
    gateway = LLMProviderConfigService(db=db, settings=settings).build_gateway_for_organization(
        tenant.organization_id
    )
    scoped_kbs = (
        verify_kb_scope(db, tenant.organization_id, payload.knowledge_base_ids)
        if payload.knowledge_base_ids
        else []
    )
    permissions = RetrievalPermissions(
        organization_id=tenant.organization_id,
        allowed_knowledge_base_ids=tenant.allowed_knowledge_base_ids,
    )
    orchestrator = DeepResearchOrchestrator(retrieval_service=retrieval, llm_gateway=gateway)
    report = await orchestrator.execute(
        query=payload.query,
        organization_id=tenant.organization_id,
        knowledge_base_ids=scoped_kbs,
        permissions=permissions,
        min_score=settings.RAG_MIN_SIMILARITY_SCORE,
        max_subagents=payload.max_subagents,
        provider=payload.provider,
        model=payload.model,
        allow_general_fallback=payload.allow_general_fallback,
    )
    return ApiResponse(success=True, data=report)


@router.get(
    "/research/artifacts/{message_id}/{artifact_index}",
    response_model=ApiResponse[MessageArtifactDetail],
    summary="Resolve an extracted message code/HTML/SVG artifact by index",
)
def get_message_artifact(
    message_id: UUID,
    artifact_index: int,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[MessageArtifactDetail]:
    """Verify tenant & conversation ownership and return the Nth artifact block."""
    if artifact_index < 1:
        raise NotFoundException("Artifact index must be >= 1.")

    msg_repo = MessageRepository(db)
    conv_repo = ConversationRepository(db)

    msg = msg_repo.get_by_id(tenant.organization_id, message_id)
    if msg is None:
        raise NotFoundException("Message artifact not found.")
    conv = conv_repo.get_by_id(tenant.organization_id, msg.conversation_id)
    if conv is None or conv.user_id != tenant.user_id:
        raise ForbiddenException("You do not have permission to view this artifact.")

    artifacts: list[tuple[str, str]] = []
    for match in _FENCE_RE.finditer(msg.content or ""):
        lang = (match.group(1) or "text").strip().lower()
        code = (match.group(2) or "").rstrip()
        if (
            len(code.splitlines()) < 3
            and len(code) < 100
            and lang not in {"html", "svg", "mermaid"}
        ):
            continue
        artifacts.append((lang, code))

    if artifact_index > len(artifacts):
        raise NotFoundException("Artifact index not found inside message.")

    lang, code = artifacts[artifact_index - 1]
    return ApiResponse(
        success=True,
        data=MessageArtifactDetail(
            message_id=msg.id,
            conversation_id=conv.id,
            artifact_index=artifact_index,
            title=f"{lang.upper()} Artifact #{artifact_index}",
            language=lang,
            code=code,
            line_count=len(code.splitlines()),
            created_at=msg.created_at,
            metadata=dict(msg.metadata_json or {}),
        ),
    )
