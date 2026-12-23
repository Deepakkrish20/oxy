"""Admin & public endpoints for model role assignments, Web Search config, and Chat Prefs."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_db_session,
    require_admin,
)
from app.schemas.common import ApiResponse
from app.schemas.workspace_settings import (
    ImageGenerationConfigResponse,
    ImageGenerationConfigUpdate,
    ImageGenTestRequest,
    ImageGenTestResponse,
    IndexSettingsResponse,
    IndexSettingsUpdateRequest,
    PublicWorkspaceConfigResponse,
    WebSearchTestRequest,
    WebSearchTestResponse,
    WorkspaceBrandingConfig,
    WorkspaceSettingsResponse,
    WorkspaceSettingsUpdateRequest,
)
from app.services.workspace import WorkspaceSettingsService

router = APIRouter(tags=["Workspace Settings"])


@router.get(
    "/workspace-settings/public",
    response_model=ApiResponse[PublicWorkspaceConfigResponse],
    summary="Read safe workspace UI configuration",
)
def get_public_workspace_config(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[PublicWorkspaceConfigResponse]:
    """Return safe workspace defaults for chat model controls and limits."""
    data = WorkspaceSettingsService(db).get_public_config(ctx.organization_id)
    return ApiResponse(success=True, data=data)


@router.get(
    "/admin/workspace-settings",
    response_model=ApiResponse[WorkspaceSettingsResponse],
    summary="Get full admin workspace settings",
)
def get_admin_workspace_settings(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[WorkspaceSettingsResponse]:
    """Return full model role assignments, web search config, and chat preferences."""
    data = WorkspaceSettingsService(db).get_settings(ctx.organization_id)
    return ApiResponse(success=True, data=data)


@router.patch(
    "/admin/workspace-settings",
    response_model=ApiResponse[WorkspaceSettingsResponse],
    summary="Update admin workspace settings",
)
def update_admin_workspace_settings(
    payload: WorkspaceSettingsUpdateRequest,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[WorkspaceSettingsResponse]:
    """Update model role assignments, web search credentials, or chat preferences."""
    updated = WorkspaceSettingsService(db).update_settings(ctx.organization_id, payload)
    return ApiResponse(success=True, message="Workspace settings saved.", data=updated)


@router.post(
    "/admin/workspace-settings/web-search/test",
    response_model=ApiResponse[WebSearchTestResponse],
    summary="Test web search provider connectivity",
)
async def test_web_search_provider(
    payload: WebSearchTestRequest,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[WebSearchTestResponse]:
    """Validate selected web search provider connection cleanly."""
    result = await WorkspaceSettingsService(db).test_web_search(ctx.organization_id, payload)
    return ApiResponse(success=True, data=result)


@router.get(
    "/admin/index-settings",
    response_model=ApiResponse[IndexSettingsResponse],
    summary="Get workspace index settings and vector telemetry",
)
def get_admin_index_settings(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[IndexSettingsResponse]:
    """Return workspace chunking, quantization, hybrid scoring, and live pgvector telemetry."""
    data = WorkspaceSettingsService(db).get_index_settings(ctx.organization_id)
    return ApiResponse(success=True, data=data)


@router.patch(
    "/admin/index-settings",
    response_model=ApiResponse[IndexSettingsResponse],
    summary="Update workspace index settings",
)
def update_admin_index_settings(
    payload: IndexSettingsUpdateRequest,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[IndexSettingsResponse]:
    """Update workspace chunking, quantization, retrieval tuning, and embedding rate limit."""
    updated = WorkspaceSettingsService(db).update_index_settings(
        ctx.organization_id, payload.config
    )
    return ApiResponse(success=True, message="Index settings saved.", data=updated)


@router.get(
    "/admin/branding",
    response_model=ApiResponse[WorkspaceBrandingConfig],
    summary="Get workspace appearance and branding",
)
def get_admin_branding(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[WorkspaceBrandingConfig]:
    """Return workspace name, accent color preset, and custom greeting copy."""
    data = WorkspaceSettingsService(db).get_branding(ctx.organization_id)
    return ApiResponse(success=True, data=data)


@router.patch(
    "/admin/branding",
    response_model=ApiResponse[WorkspaceBrandingConfig],
    summary="Update workspace appearance and branding",
)
def update_admin_branding(
    payload: WorkspaceBrandingConfig,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[WorkspaceBrandingConfig]:
    """Save workspace branding preferences."""
    updated = WorkspaceSettingsService(db).update_branding(ctx.organization_id, payload)
    return ApiResponse(success=True, message="Workspace branding updated.", data=updated)


@router.get(
    "/admin/image-generation",
    response_model=ApiResponse[ImageGenerationConfigResponse],
    summary="Get workspace image generation configuration",
)
def get_admin_image_generation(
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[ImageGenerationConfigResponse]:
    """Return workspace image generation provider settings."""
    data = WorkspaceSettingsService(db).get_image_generation(ctx.organization_id)
    return ApiResponse(success=True, data=data)


@router.patch(
    "/admin/image-generation",
    response_model=ApiResponse[ImageGenerationConfigResponse],
    summary="Update workspace image generation configuration",
)
def update_admin_image_generation(
    payload: ImageGenerationConfigUpdate,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[ImageGenerationConfigResponse]:
    """Save image generation provider configuration."""
    updated = WorkspaceSettingsService(db).update_image_generation(ctx.organization_id, payload)
    return ApiResponse(success=True, message="Image generation settings saved.", data=updated)


@router.post(
    "/admin/image-generation/test",
    response_model=ApiResponse[ImageGenTestResponse],
    summary="Test image generation provider connectivity",
)
async def test_image_generation_provider(
    payload: ImageGenTestRequest,
    ctx: TenantContext = Depends(require_admin),
    db: Session = Depends(get_db_session),
) -> ApiResponse[ImageGenTestResponse]:
    """Validate image generation endpoint or API key."""
    result = await WorkspaceSettingsService(db).test_image_generation(ctx.organization_id, payload)
    return ApiResponse(success=True, data=result)
