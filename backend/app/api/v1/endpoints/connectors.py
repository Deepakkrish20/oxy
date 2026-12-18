"""External data-source connector endpoints (Member 3)."""

from fastapi import APIRouter, Depends

from app.api.dependencies import (
    TenantContext,
    get_connector_sync_service,
    get_current_tenant_context,
)
from app.schemas.common import ApiResponse
from app.schemas.connectors import (
    ConnectorDescriptor,
    ConnectorSyncRequest,
    ConnectorSyncResponse,
)
from app.services.connectors import ConnectorSyncService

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
    summary="Sync external source into knowledge base",
    description=(
        "Fetch documents from an external connector (e.g. web_url, github) and queue them "
        "into the MinIO + Celery + pgvector ingestion pipeline."
    ),
)
async def sync_connector(
    payload: ConnectorSyncRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    sync_service: ConnectorSyncService = Depends(get_connector_sync_service),
) -> ApiResponse[ConnectorSyncResponse]:
    """Sync external content into a tenant-scoped knowledge base."""
    uploaded = await sync_service.sync_to_knowledge_base(
        tenant=tenant,
        knowledge_base_id=payload.knowledge_base_id,
        connector_type=payload.connector_type,
        config=payload.config,
    )
    return ApiResponse(
        success=True,
        message=f"Synced {len(uploaded)} resource(s) for ingestion.",
        data=ConnectorSyncResponse(
            connector_type=payload.connector_type,
            knowledge_base_id=payload.knowledge_base_id,
            synced_count=len(uploaded),
            documents=uploaded,
        ),
    )
