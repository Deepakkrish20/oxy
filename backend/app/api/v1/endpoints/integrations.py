"""Workspace & Admin Action / MCP Integration CRUD and probing endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import TenantContext, get_current_tenant_context, get_db_session
from app.schemas.common import ApiResponse
from app.schemas.integrations import (
    IntegrationCreateRequest,
    IntegrationProbeRequest,
    IntegrationProbeResponse,
    IntegrationSummary,
    IntegrationUpdateRequest,
)
from app.services.integrations.service import IntegrationService

router = APIRouter(prefix="/integrations", tags=["Integrations"])


@router.get(
    "",
    response_model=ApiResponse[list[IntegrationSummary]],
    summary="List OpenAPI, MCP, and GraphQL integrations",
)
def list_integrations(
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[list[IntegrationSummary]]:
    """Return configured external Action & MCP integrations scoped to the organization."""
    items = IntegrationService(db).list_integrations(tenant=tenant)
    return ApiResponse(success=True, data=items)


@router.post(
    "/probe",
    response_model=ApiResponse[IntegrationProbeResponse],
    summary="Probe integration endpoint or OpenAPI spec",
)
async def probe_integration_preview(
    payload: IntegrationProbeRequest,
    _tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[IntegrationProbeResponse]:
    """Validate an MCP/OpenAPI/GraphQL endpoint or inline OpenAPI spec before saving."""
    res = await IntegrationService(db).probe_preview(payload)
    return ApiResponse(success=True, data=res)


@router.post(
    "",
    response_model=ApiResponse[IntegrationSummary],
    summary="Create action integration",
)
def create_integration(
    payload: IntegrationCreateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[IntegrationSummary]:
    """Create a new MCP server, OpenAPI tool, or GraphQL integration."""
    created = IntegrationService(db).create_integration(tenant=tenant, payload=payload)
    return ApiResponse(
        success=True,
        message=f"Integration '{created.name}' created.",
        data=created,
    )


@router.patch(
    "/{integration_id}",
    response_model=ApiResponse[IntegrationSummary],
    summary="Update action integration",
)
def update_integration(
    integration_id: UUID,
    payload: IntegrationUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[IntegrationSummary]:
    """Update endpoint URL, auth credentials, OpenAPI spec, or active status."""
    updated = IntegrationService(db).update_integration(
        tenant=tenant, integration_id=integration_id, payload=payload
    )
    return ApiResponse(
        success=True,
        message=f"Integration '{updated.name}' updated.",
        data=updated,
    )


@router.post(
    "/{integration_id}/probe",
    response_model=ApiResponse[IntegrationProbeResponse],
    summary="Test connection and refresh discovered tools",
)
async def probe_saved_integration(
    integration_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[IntegrationProbeResponse]:
    """Probe a saved integration endpoint and update its discovered tools cache."""
    res = await IntegrationService(db).probe_saved(tenant=tenant, integration_id=integration_id)
    return ApiResponse(success=True, data=res)


@router.delete(
    "/{integration_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete action integration",
)
def delete_integration(
    integration_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[dict[str, str]]:
    """Delete an external integration within organization scope."""
    IntegrationService(db).delete_integration(tenant=tenant, integration_id=integration_id)
    return ApiResponse(success=True, data={"id": str(integration_id), "status": "deleted"})
