"""Endpoints for Workspace Usage Analytics, Personal Usage, CSV export, and Spending Limits."""

import csv
import io

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_db_session,
    require_admin,
)
from app.schemas.common import ApiResponse
from app.schemas.usage import (
    SpendingLimitsConfig,
    SpendingLimitsUpdateRequest,
    UsageAnalyticsResponse,
)
from app.services.workspace.usage_service import UsageAnalyticsService

router = APIRouter(tags=["Usage & Budgets"])


@router.get(
    "/admin/spending-limits",
    response_model=ApiResponse[SpendingLimitsConfig],
    summary="Get workspace and group spending rate limits",
)
def get_admin_spending_limits(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SpendingLimitsConfig]:
    """Return workspace, per-user default, and user-group token/spending limits."""
    data = UsageAnalyticsService(db).get_spending_limits(ctx.organization_id)
    return ApiResponse(success=True, data=data)


@router.put(
    "/admin/spending-limits",
    response_model=ApiResponse[SpendingLimitsConfig],
    summary="Save workspace and group spending rate limits",
)
def update_admin_spending_limits(
    payload: SpendingLimitsUpdateRequest,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SpendingLimitsConfig]:
    """Update token and spending budget limits across workspace and groups."""
    updated = UsageAnalyticsService(db).update_spending_limits(ctx.organization_id, payload)
    return ApiResponse(success=True, message="Spending limits updated.", data=updated)


@router.get(
    "/admin/usage",
    response_model=ApiResponse[UsageAnalyticsResponse],
    summary="Get workspace-wide usage and token analytics",
)
def get_admin_usage_analytics(
    days: int = Query(default=30, ge=1, le=365),
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[UsageAnalyticsResponse]:
    """Aggregate messages, feedback, active users, agent usage, and estimated cost."""
    report = UsageAnalyticsService(db).get_usage_analytics(ctx.organization_id, days=days)
    return ApiResponse(success=True, data=report)


@router.get(
    "/admin/usage/export",
    summary="Export workspace daily usage metrics as CSV",
)
def export_admin_usage_csv(
    days: int = Query(default=30, ge=1, le=365),
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> Response:
    """Download daily workspace message, token, feedback, and cost breakdown as CSV."""
    report = UsageAnalyticsService(db).get_usage_analytics(ctx.organization_id, days=days)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["date", "messages", "total_tokens", "estimated_cost_usd", "thumbs_up", "thumbs_down"]
    )
    for pt in report.daily_series:
        writer.writerow(
            [
                pt.date,
                pt.messages,
                pt.total_tokens,
                f"{pt.estimated_cost_usd:.4f}",
                pt.thumbs_up,
                pt.thumbs_down,
            ]
        )
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="cube-usage-{days}d.csv"'},
    )


@router.get(
    "/usage/me",
    response_model=ApiResponse[UsageAnalyticsResponse],
    summary="Get current user's personal token and message usage",
)
def get_personal_usage(
    days: int = Query(default=30, ge=1, le=365),
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[UsageAnalyticsResponse]:
    """Return usage analytics strictly scoped to the authenticated user."""
    report = UsageAnalyticsService(db).get_usage_analytics(
        ctx.organization_id, days=days, user_id_filter=ctx.user_id
    )
    return ApiResponse(success=True, data=report)
