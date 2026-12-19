"""Admin-only endpoints for managing organization users, roles, groups, and API keys."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import TenantContext, get_admin_access_service, require_admin
from app.schemas.auth import (
    AdminInviteUserRequest,
    AdminInviteUserResponse,
    AdminUpdateUserRequest,
    AdminUserSummary,
    CreateRoleRequest,
    CreateServiceKeyRequest,
    CreateServiceKeyResponse,
    CreateUserGroupRequest,
    RoleSummary,
    ServiceKeySummary,
    UpdateRoleRequest,
    UpdateUserGroupMembersRequest,
    UserGroupSummary,
)
from app.schemas.common import ApiResponse
from app.services.auth import AdminAccessService

router = APIRouter(prefix="/admin", tags=["Admin Access Control"])


@router.get("/users", response_model=ApiResponse[list[AdminUserSummary]])
def list_users(
    q: str = Query(default="", description="Filter by name or email"),
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[list[AdminUserSummary]]:
    """List users inside the admin's organization."""
    users = admin_service.list_users(ctx, q=q)
    return ApiResponse(
        success=True,
        message=f"Found {len(users)} user(s)",
        data=[AdminUserSummary(**u) for u in users],
    )


@router.post(
    "/users",
    response_model=ApiResponse[AdminInviteUserResponse],
    status_code=status.HTTP_201_CREATED,
)
def invite_user(
    payload: AdminInviteUserRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[AdminInviteUserResponse]:
    """Provision a new workspace user inside the admin's organization."""
    created = admin_service.invite_user(
        ctx,
        full_name=payload.full_name,
        email=payload.email,
        role_name=payload.role_name,
        password=payload.password,
    )
    return ApiResponse(
        success=True,
        message="Workspace user provisioned",
        data=AdminInviteUserResponse(**created),
    )


@router.patch("/users/{user_id}", response_model=ApiResponse[AdminUserSummary])
def update_user(
    user_id: UUID,
    payload: AdminUpdateUserRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[AdminUserSummary]:
    """Update a user's workspace role, display name, or active status."""
    updated = admin_service.update_user(
        ctx,
        user_id=user_id,
        role_name=payload.role_name,
        is_active=payload.is_active,
        full_name=payload.full_name,
    )
    return ApiResponse(
        success=True,
        message="User updated",
        data=AdminUserSummary(**updated),
    )


@router.get("/roles", response_model=ApiResponse[list[RoleSummary]])
def list_roles(
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[list[RoleSummary]]:
    """List workspace roles and permissions."""
    roles = admin_service.list_roles(ctx)
    return ApiResponse(
        success=True,
        message=f"Found {len(roles)} role(s)",
        data=[RoleSummary(**r) for r in roles],
    )


@router.post(
    "/roles",
    response_model=ApiResponse[RoleSummary],
    status_code=status.HTTP_201_CREATED,
)
def create_role(
    payload: CreateRoleRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[RoleSummary]:
    """Create a custom workspace RBAC role."""
    created = admin_service.create_role(
        ctx,
        name=payload.name,
        description=payload.description,
        permissions=payload.permissions,
    )
    return ApiResponse(
        success=True,
        message="Custom role created",
        data=RoleSummary(**created),
    )


@router.patch("/roles/{role_id}", response_model=ApiResponse[RoleSummary])
def update_role(
    role_id: UUID,
    payload: UpdateRoleRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[RoleSummary]:
    """Update description or permission strings on an RBAC role."""
    updated = admin_service.update_role(
        ctx,
        role_id=role_id,
        description=payload.description,
        permissions=payload.permissions,
    )
    return ApiResponse(
        success=True,
        message="Role permissions updated",
        data=RoleSummary(**updated),
    )


@router.get("/groups", response_model=ApiResponse[list[UserGroupSummary]])
def list_groups(
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[list[UserGroupSummary]]:
    """List user groups inside the organization."""
    groups = admin_service.list_groups(ctx)
    return ApiResponse(
        success=True,
        message=f"Found {len(groups)} group(s)",
        data=[UserGroupSummary(**g) for g in groups],
    )


@router.post(
    "/groups",
    response_model=ApiResponse[UserGroupSummary],
    status_code=status.HTTP_201_CREATED,
)
def create_group(
    payload: CreateUserGroupRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[UserGroupSummary]:
    """Create a user group inside the organization."""
    created = admin_service.create_group(
        ctx,
        name=payload.name,
        description=payload.description,
        user_ids=payload.user_ids,
    )
    return ApiResponse(
        success=True,
        message="User group created",
        data=UserGroupSummary(**created),
    )


@router.put("/groups/{group_id}/members", response_model=ApiResponse[UserGroupSummary])
def update_group_members(
    group_id: UUID,
    payload: UpdateUserGroupMembersRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[UserGroupSummary]:
    """Replace member list for an organization group."""
    updated = admin_service.update_group_members(
        ctx,
        group_id=group_id,
        user_ids=payload.user_ids,
    )
    return ApiResponse(
        success=True,
        message="Group members updated",
        data=UserGroupSummary(**updated),
    )


@router.delete("/groups/{group_id}", response_model=ApiResponse[dict])
def delete_group(
    group_id: UUID,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[dict]:
    """Delete an organization user group."""
    admin_service.delete_group(ctx, group_id)
    return ApiResponse(
        success=True,
        message="User group deleted",
        data={"id": str(group_id), "deleted": True},
    )


@router.get("/service-accounts", response_model=ApiResponse[list[ServiceKeySummary]])
def list_service_keys(
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[list[ServiceKeySummary]]:
    """List organization service account API keys."""
    keys = admin_service.list_service_keys(ctx)
    return ApiResponse(
        success=True,
        message=f"Found {len(keys)} service key(s)",
        data=[ServiceKeySummary.model_validate(k, from_attributes=True) for k in keys],
    )


@router.post(
    "/service-accounts",
    response_model=ApiResponse[CreateServiceKeyResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_service_key(
    payload: CreateServiceKeyRequest,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[CreateServiceKeyResponse]:
    """Create a service account API key returning the raw secret once."""
    created = admin_service.create_service_key(
        ctx,
        name=payload.name,
        role=payload.role,
    )
    return ApiResponse(
        success=True,
        message="Service API key created",
        data=CreateServiceKeyResponse(**created),
    )


@router.delete("/service-accounts/{key_id}", response_model=ApiResponse[dict])
def revoke_service_key(
    key_id: UUID,
    ctx: TenantContext = Depends(require_admin),
    admin_service: AdminAccessService = Depends(get_admin_access_service),
) -> ApiResponse[dict]:
    """Revoke and delete a service account API key."""
    admin_service.revoke_service_key(ctx, key_id)
    return ApiResponse(
        success=True,
        message="Service API key revoked",
        data={"id": str(key_id), "revoked": True},
    )
