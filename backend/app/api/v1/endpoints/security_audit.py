"""Admin endpoints for Security & Hardening policy and Audit Log telemetry."""

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.dependencies import TenantContext, get_db_session, require_admin
from app.schemas.common import ApiResponse
from app.schemas.security_audit import (
    AuditLogListResponse,
    AuditStreamStatusResponse,
    SecurityHardeningConfig,
    SecurityHardeningUpdateRequest,
)
from app.services.security import AuditLogService, SecurityHardeningService

router = APIRouter(prefix="/admin", tags=["Security & Audit Logs"])


def _client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


@router.get("/security", response_model=ApiResponse[SecurityHardeningConfig])
def get_security_hardening(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SecurityHardeningConfig]:
    """Return organization security hardening, password policy, privacy, and audit config."""
    cfg = SecurityHardeningService(db).get_config(ctx.organization_id)
    return ApiResponse(success=True, data=cfg)


@router.patch("/security", response_model=ApiResponse[SecurityHardeningConfig])
def update_security_hardening(
    payload: SecurityHardeningUpdateRequest,
    request: Request,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SecurityHardeningConfig]:
    """Update organization security hardening configuration."""
    updated = SecurityHardeningService(db).update_config(
        ctx.organization_id,
        payload,
        actor_user_id=ctx.user_id,
        ip_address=_client_ip(request),
        request_id=getattr(request.state, "request_id", None),
    )
    return ApiResponse(success=True, message="Security configuration updated.", data=updated)


@router.get("/audit-logs/status", response_model=ApiResponse[AuditStreamStatusResponse])
def get_audit_stream_status(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[AuditStreamStatusResponse]:
    """Return 24-hour audit stream health and event counts by category."""
    status = AuditLogService(db).get_stream_status(ctx.organization_id)
    return ApiResponse(success=True, data=status)


@router.get("/audit-logs", response_model=ApiResponse[AuditLogListResponse])
def list_audit_logs(
    category: str = Query(default="all"),
    status: str = Query(default="all"),
    q: str = Query(default=""),
    days: int = Query(default=30, ge=1, le=365),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[AuditLogListResponse]:
    """List filterable, paginated organization audit logs."""
    result = AuditLogService(db).list_logs(
        ctx.organization_id,
        category=category,
        status=status,
        q=q,
        days=days,
        limit=limit,
        offset=offset,
    )
    return ApiResponse(success=True, data=result)


@router.get("/audit-logs/export")
def export_audit_logs_csv(
    request: Request,
    category: str = Query(default="all"),
    status: str = Query(default="all"),
    q: str = Query(default=""),
    days: int = Query(default=30, ge=1, le=365),
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> Response:
    """Export filtered audit logs as downloadable CSV and record the export audit event."""
    svc = AuditLogService(db)
    csv_body = svc.export_csv(
        ctx.organization_id,
        category=category,
        status=status,
        q=q,
        days=days,
    )
    svc.record_event(
        organization_id=ctx.organization_id,
        actor_user_id=ctx.user_id,
        category="data_export",
        action="audit_logs.exported",
        resource_type="audit_log",
        ip_address=_client_ip(request),
        request_id=getattr(request.state, "request_id", None),
        details={"category": category, "status": status, "days": days},
    )
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="cube-audit-logs-{days}d.csv"'},
    )
