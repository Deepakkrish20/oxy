"""Endpoints for Scheduled Automations CRUD and on-demand execution."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_chat_service,
    get_current_tenant_context,
    get_db_session,
)
from app.schemas.automations import (
    AutomationCreateRequest,
    AutomationSummary,
    AutomationUpdateRequest,
)
from app.schemas.common import ApiResponse
from app.services.automations.service import AutomationService
from app.services.chat.service import ChatService

router = APIRouter(prefix="/automations", tags=["Automations"])


@router.get(
    "",
    response_model=ApiResponse[list[AutomationSummary]],
    summary="List scheduled automations",
)
def list_automations(
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[list[AutomationSummary]]:
    """List recurring prompt & research automations scoped to the organization."""
    items = AutomationService(db).list_automations(tenant=tenant)
    return ApiResponse(success=True, data=items)


@router.post(
    "",
    response_model=ApiResponse[AutomationSummary],
    summary="Create scheduled automation",
)
def create_automation(
    payload: AutomationCreateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[AutomationSummary]:
    """Create a recurring AI briefing or scheduled search task."""
    created = AutomationService(db).create_automation(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message=f"Scheduled '{created.name}'.", data=created)


@router.patch(
    "/{automation_id}",
    response_model=ApiResponse[AutomationSummary],
    summary="Update scheduled automation",
)
def update_automation(
    automation_id: UUID,
    payload: AutomationUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[AutomationSummary]:
    """Update schedule cadence, prompt, agent, or enabled status."""
    updated = AutomationService(db).update_automation(
        tenant=tenant, automation_id=automation_id, payload=payload
    )
    return ApiResponse(success=True, message=f"Updated '{updated.name}'.", data=updated)


@router.post(
    "/{automation_id}/run",
    response_model=ApiResponse[AutomationSummary],
    summary="Run scheduled automation immediately",
)
async def run_automation_now(
    automation_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[AutomationSummary]:
    """Execute a scheduled automation immediately and return its saved output summary."""
    result = await AutomationService(db).run_now(
        tenant=tenant, automation_id=automation_id, chat_service=chat_service
    )
    return ApiResponse(
        success=result.last_status == "succeeded",
        message=result.last_error or f"Completed run for '{result.name}'.",
        data=result,
    )


@router.delete(
    "/{automation_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete scheduled automation",
)
def delete_automation(
    automation_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[dict[str, str]]:
    """Delete a scheduled automation."""
    AutomationService(db).delete_automation(tenant=tenant, automation_id=automation_id)
    return ApiResponse(success=True, data={"id": str(automation_id), "status": "deleted"})
