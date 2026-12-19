"""External data-source connector discovery, sync, and schedule endpoints (Member 3)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import (
    TenantContext,
    get_connector_management_service,
    get_connector_sync_service,
    get_current_tenant_context,
    get_pagination_params,
)
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.schemas.connectors import (
    ConnectorConfigCreateRequest,
    ConnectorConfigResponse,
    ConnectorConfigUpdateRequest,
    ConnectorDescriptor,
    ConnectorSyncRequest,
    ConnectorSyncResponse,
    ConnectorSyncRunResponse,
    IndexingOverviewResponse,
)
from app.services.connectors import ConnectorManagementService, ConnectorSyncService

router = APIRouter(prefix="/connectors", tags=["Connectors"])


@router.get(
    "/types",
    response_model=ApiResponse[list[ConnectorDescriptor]],
    summary="List available connectors",
    description="Return registered external data-source connectors.",
)
def list_connector_types(
    sync_service: ConnectorSyncService = Depends(get_connector_sync_service),
) -> ApiResponse[list[ConnectorDescriptor]]:
    """Return available external connector descriptors."""
    items = [ConnectorDescriptor(**item) for item in sync_service.list_supported_connectors()]
    return ApiResponse(success=True, data=items)


@router.post(
    "/sync",
    response_model=ApiResponse[ConnectorSyncResponse],
    summary="Run an ad-hoc external sync",
    description=(
        "Fetch documents from an external connector (web_url, github, google_drive, notion, "
        "slack) and queue them into MinIO + Celery + pgvector with SHA-256 deduplication."
    ),
)
async def sync_connector(
    payload: ConnectorSyncRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    sync_service: ConnectorSyncService = Depends(get_connector_sync_service),
) -> ApiResponse[ConnectorSyncResponse]:
    """Sync external content into a tenant-scoped knowledge base."""
    stats = await sync_service.sync_to_knowledge_base_with_stats(
        tenant=tenant,
        knowledge_base_id=payload.knowledge_base_id,
        connector_type=payload.connector_type,
        config=payload.config,
    )
    return ApiResponse(
        success=True,
        message=(
            f"Synced {stats.items_synced} resource(s) "
            f"({stats.items_skipped} unchanged skipped)."
        ),
        data=ConnectorSyncResponse(
            connector_type=payload.connector_type,
            knowledge_base_id=payload.knowledge_base_id,
            synced_count=stats.items_synced,
            skipped_count=stats.items_skipped,
            documents=stats.documents,
        ),
    )


@router.get(
    "/overview",
    response_model=ApiResponse[IndexingOverviewResponse],
    summary="Get fleet-wide indexing status and telemetry",
    description=(
        "Return active/paused/failing connector counts, indexed document metrics, "
        "throughput bins, connector status rows, and recent sync run feed."
    ),
)
def get_indexing_overview(
    window: str = Query(default="24h", pattern="^(1h|24h|7d)$"),
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[IndexingOverviewResponse]:
    """Fetch fleet-wide indexing monitoring overview."""
    overview = mgmt_service.get_indexing_overview(tenant=tenant, window=window)
    return ApiResponse(success=True, data=overview)


@router.post(
    "/configs",
    response_model=ApiResponse[ConnectorConfigResponse],
    summary="Save a connector configuration",
    description="Persist an encrypted connector source and optional background sync schedule.",
)
def create_connector_config(
    payload: ConnectorConfigCreateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[ConnectorConfigResponse]:
    """Create a tenant-scoped saved connector configuration."""
    created = mgmt_service.create_config(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message="Connector configuration saved.", data=created)


@router.get(
    "/configs",
    response_model=ApiResponse[PaginatedResponse[ConnectorConfigResponse]],
    summary="List saved connector configurations",
    description="List paginated saved external connectors for the authenticated organization.",
)
def list_connector_configs(
    knowledge_base_id: UUID | None = Query(default=None),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[PaginatedResponse[ConnectorConfigResponse]]:
    """List saved tenant-scoped connector configurations."""
    page = mgmt_service.list_configs(
        tenant=tenant,
        pagination=pagination,
        knowledge_base_id=knowledge_base_id,
    )
    return ApiResponse(success=True, data=page)


@router.get(
    "/configs/{config_id}",
    response_model=ApiResponse[ConnectorConfigResponse],
    summary="Get saved connector configuration",
    description="Fetch metadata and schedule status for a saved connector configuration.",
)
def get_connector_config(
    config_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[ConnectorConfigResponse]:
    """Fetch one saved connector configuration."""
    item = mgmt_service.get_config(tenant=tenant, config_id=config_id)
    return ApiResponse(success=True, data=item)


@router.patch(
    "/configs/{config_id}",
    response_model=ApiResponse[ConnectorConfigResponse],
    summary="Update saved connector configuration",
    description="Update connector settings, encrypted credentials, enabled state, or schedule.",
)
def update_connector_config(
    config_id: UUID,
    payload: ConnectorConfigUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[ConnectorConfigResponse]:
    """Partially update a saved connector configuration."""
    updated = mgmt_service.update_config(tenant=tenant, config_id=config_id, payload=payload)
    return ApiResponse(success=True, message="Connector configuration updated.", data=updated)


@router.delete(
    "/configs/{config_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete saved connector configuration",
    description="Delete a saved connector configuration and its sync execution history.",
)
def delete_connector_config(
    config_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[dict[str, str]]:
    """Delete an organization-scoped connector configuration."""
    mgmt_service.delete_config(tenant=tenant, config_id=config_id)
    return ApiResponse(success=True, data={"id": str(config_id), "status": "deleted"})


@router.post(
    "/configs/{config_id}/sync",
    response_model=ApiResponse[ConnectorSyncRunResponse],
    summary="Trigger manual sync for saved connector",
    description="Execute an immediate incremental sync using stored encrypted credentials.",
)
async def sync_saved_connector(
    config_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[ConnectorSyncRunResponse]:
    """Run an immediate manual sync for a saved connector configuration."""
    run = await mgmt_service.execute_saved_sync(
        organization_id=tenant.organization_id,
        config_id=config_id,
        trigger_type="manual",
        tenant=tenant,
    )
    return ApiResponse(
        success=True,
        message=(
            f"Sync completed: {run.items_synced} synced, {run.items_skipped} skipped."
        ),
        data=run,
    )


@router.get(
    "/configs/{config_id}/runs",
    response_model=ApiResponse[PaginatedResponse[ConnectorSyncRunResponse]],
    summary="List sync execution history",
    description="List manual and scheduled sync run audit records for a saved connector.",
)
def list_connector_sync_runs(
    config_id: UUID,
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    mgmt_service: ConnectorManagementService = Depends(get_connector_management_service),
) -> ApiResponse[PaginatedResponse[ConnectorSyncRunResponse]]:
    """Fetch paginated execution history for one saved connector configuration."""
    page = mgmt_service.list_sync_runs(
        tenant=tenant, config_id=config_id, pagination=pagination
    )
    return ApiResponse(success=True, data=page)
