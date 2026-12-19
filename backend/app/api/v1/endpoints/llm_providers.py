"""Multi-LLM provider management, connectivity check, and model discovery endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_llm_gateway,
    get_llm_provider_config_service,
)
from app.schemas.common import ApiResponse
from app.schemas.llm_provider import (
    LLMModelCatalogResponse,
    LLMProviderCreate,
    LLMProviderResponse,
    LLMProviderTestRequest,
    LLMProviderTestResponse,
    LLMProviderUpdate,
)
from app.services.llm.config_service import LLMProviderConfigService
from app.services.llm.gateway import LLMGateway

router = APIRouter(prefix="/llm-providers", tags=["LLM Providers"])


@router.get(
    "",
    response_model=ApiResponse[list[LLMProviderResponse]],
    summary="List tenant LLM providers",
    description="Return configured LLM providers for the current organization (secrets masked).",
)
def list_llm_providers(
    tenant: TenantContext = Depends(get_current_tenant_context),
    service: LLMProviderConfigService = Depends(get_llm_provider_config_service),
) -> ApiResponse[list[LLMProviderResponse]]:
    """List persisted LLM provider configs scoped to the tenant."""
    return ApiResponse(success=True, data=service.list_providers(tenant.organization_id))


@router.get(
    "/models",
    response_model=ApiResponse[LLMModelCatalogResponse],
    summary="List available LLM models",
    description=(
        "Return unified selectable models combining tenant database providers and "
        "environment-configured providers with live model discovery."
    ),
)
async def list_available_models(
    tenant: TenantContext = Depends(get_current_tenant_context),
    service: LLMProviderConfigService = Depends(get_llm_provider_config_service),
    base_gateway: LLMGateway = Depends(get_llm_gateway),
) -> ApiResponse[LLMModelCatalogResponse]:
    """Return active model catalog for chat and agent selection."""
    catalog = await service.get_model_catalog(
        organization_id=tenant.organization_id,
        base_gateway=base_gateway,
    )
    return ApiResponse(success=True, data=catalog)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=ApiResponse[LLMProviderResponse],
    summary="Create an LLM provider config",
    description="Save a tenant LLM provider configuration with encrypted optional API credentials.",
)
def create_llm_provider(
    payload: LLMProviderCreate,
    tenant: TenantContext = Depends(get_current_tenant_context),
    service: LLMProviderConfigService = Depends(get_llm_provider_config_service),
) -> ApiResponse[LLMProviderResponse]:
    """Create a new tenant LLM provider configuration."""
    created = service.create_provider(tenant.organization_id, payload)
    return ApiResponse(success=True, data=created)


@router.patch(
    "/{provider_id}",
    response_model=ApiResponse[LLMProviderResponse],
    summary="Update an LLM provider config",
    description="Update model list, credentials, priority, or default flag for a tenant provider.",
)
def update_llm_provider(
    provider_id: UUID,
    payload: LLMProviderUpdate,
    tenant: TenantContext = Depends(get_current_tenant_context),
    service: LLMProviderConfigService = Depends(get_llm_provider_config_service),
) -> ApiResponse[LLMProviderResponse]:
    """Update an existing tenant LLM provider configuration."""
    updated = service.update_provider(tenant.organization_id, provider_id, payload)
    return ApiResponse(success=True, data=updated)


@router.delete(
    "/{provider_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete an LLM provider config",
    description="Remove a tenant LLM provider configuration.",
)
def delete_llm_provider(
    provider_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    service: LLMProviderConfigService = Depends(get_llm_provider_config_service),
) -> ApiResponse[dict[str, str]]:
    """Delete a tenant LLM provider configuration."""
    service.delete_provider(tenant.organization_id, provider_id)
    return ApiResponse(
        success=True,
        data={"id": str(provider_id), "status": "deleted"},
    )


@router.post(
    "/test",
    response_model=ApiResponse[LLMProviderTestResponse],
    summary="Test LLM provider connection",
    description="Probe connectivity, discover models, and optionally run a test completion.",
)
async def test_llm_provider(
    payload: LLMProviderTestRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    service: LLMProviderConfigService = Depends(get_llm_provider_config_service),
) -> ApiResponse[LLMProviderTestResponse]:
    """Validate an unsaved or stored LLM provider runtime."""
    result = await service.test_provider(tenant.organization_id, payload)
    return ApiResponse(success=True, data=result)
