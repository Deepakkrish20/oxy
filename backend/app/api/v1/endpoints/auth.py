"""Authentication, profile, and Personal Access Token (PAT) API routes."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_auth_service,
    get_current_tenant_context,
    get_db_session,
)
from app.db.models import User
from app.schemas.auth import (
    AuthTokenResponse,
    CreatePatRequest,
    CreatePatResponse,
    LoginRequest,
    PasswordChangeRequest,
    PersonalAccessTokenSummary,
    ProfileUpdateRequest,
    RefreshTokenRequest,
    RegisterRequest,
    UserPreferencesConfig,
    UserPreferencesUpdateRequest,
    UserProfileResponse,
)
from app.schemas.common import ApiResponse
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=ApiResponse[AuthTokenResponse],
    status_code=status.HTTP_201_CREATED,
)
def register_account(
    payload: RegisterRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[AuthTokenResponse]:
    """Register a user account (first real user in a workspace becomes admin)."""
    data = auth_service.register(
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        organization_name=payload.organization_name,
        organization_slug=payload.organization_slug,
    )
    return ApiResponse(
        success=True,
        message="Account registered successfully",
        data=AuthTokenResponse(**data),
    )


@router.post("/login", response_model=ApiResponse[AuthTokenResponse])
def login_account(
    payload: LoginRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[AuthTokenResponse]:
    """Authenticate with email and password and receive JWT access & refresh tokens."""
    data = auth_service.login(
        email=payload.email,
        password=payload.password,
        organization_slug=payload.organization_slug,
    )
    return ApiResponse(
        success=True,
        message="Signed in successfully",
        data=AuthTokenResponse(**data),
    )


@router.post("/refresh", response_model=ApiResponse[AuthTokenResponse])
def refresh_session(
    payload: RefreshTokenRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[AuthTokenResponse]:
    """Rotate JWT access and refresh tokens."""
    data = auth_service.refresh(payload.refresh_token)
    return ApiResponse(
        success=True,
        message="Session refreshed",
        data=AuthTokenResponse(**data),
    )


@router.post("/logout", response_model=ApiResponse[dict])
def logout_session() -> ApiResponse[dict]:
    """Acknowledge client session termination."""
    return ApiResponse(success=True, message="Signed out successfully", data={"logged_out": True})


@router.get("/me", response_model=ApiResponse[UserProfileResponse])
def get_me(
    ctx: TenantContext = Depends(get_current_tenant_context),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[UserProfileResponse]:
    """Return currently authenticated user profile and workspace role."""
    profile = auth_service.get_current_profile(ctx)
    return ApiResponse(
        success=True,
        message="Authenticated user profile retrieved",
        data=UserProfileResponse(**profile),
    )


@router.patch("/me", response_model=ApiResponse[UserProfileResponse])
def update_me(
    payload: ProfileUpdateRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[UserProfileResponse]:
    """Update current user's display name."""
    profile = auth_service.update_current_profile(ctx, full_name=payload.full_name)
    return ApiResponse(
        success=True,
        message="Profile updated",
        data=UserProfileResponse(**profile),
    )


@router.post("/password", response_model=ApiResponse[dict])
def change_password(
    payload: PasswordChangeRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[dict]:
    """Change current user's password after verifying existing password."""
    auth_service.change_password(
        ctx,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return ApiResponse(
        success=True,
        message="Password updated successfully",
        data={"updated": True},
    )


@router.get("/preferences", response_model=ApiResponse[UserPreferencesConfig])
def get_user_preferences(
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[UserPreferencesConfig]:
    """Return the signed-in user's appearance and personal chat preferences."""
    user = db.execute(
        select(User).where(User.organization_id == ctx.organization_id, User.id == ctx.user_id)
    ).scalar_one_or_none()
    raw = dict(user.preferences_json or {}) if user is not None else {}
    return ApiResponse(success=True, data=UserPreferencesConfig(**raw))


@router.patch("/preferences", response_model=ApiResponse[UserPreferencesConfig])
def update_user_preferences(
    payload: UserPreferencesUpdateRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[UserPreferencesConfig]:
    """Persist personal appearance and default chat settings onto User.preferences_json."""
    user = db.execute(
        select(User).where(User.organization_id == ctx.organization_id, User.id == ctx.user_id)
    ).scalar_one_or_none()
    if user is None:
        return ApiResponse(success=True, data=UserPreferencesConfig())
    merged = dict(user.preferences_json or {})
    merged.update(payload.model_dump(exclude_unset=True))
    cfg = UserPreferencesConfig(**merged)
    user.preferences_json = cfg.model_dump(mode="json")
    db.commit()
    db.refresh(user)
    return ApiResponse(success=True, message="Preferences saved.", data=cfg)


@router.get("/pats", response_model=ApiResponse[list[PersonalAccessTokenSummary]])
def list_pats(
    ctx: TenantContext = Depends(get_current_tenant_context),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[list[PersonalAccessTokenSummary]]:
    """List Personal Access Tokens belonging to the authenticated user."""
    tokens = auth_service.list_pats(ctx)
    return ApiResponse(
        success=True,
        message=f"Found {len(tokens)} personal access token(s)",
        data=[PersonalAccessTokenSummary.model_validate(t, from_attributes=True) for t in tokens],
    )


@router.post(
    "/pats",
    response_model=ApiResponse[CreatePatResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_pat(
    payload: CreatePatRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[CreatePatResponse]:
    """Create a scoped Personal Access Token returning the plaintext token once."""
    created = auth_service.create_pat(
        ctx,
        name=payload.name,
        expires_in_days=payload.expires_in_days,
    )
    return ApiResponse(
        success=True,
        message="Personal access token created",
        data=CreatePatResponse(**created),
    )


@router.delete("/pats/{pat_id}", response_model=ApiResponse[dict])
def revoke_pat(
    pat_id: UUID,
    ctx: TenantContext = Depends(get_current_tenant_context),
    auth_service: AuthService = Depends(get_auth_service),
) -> ApiResponse[dict]:
    """Revoke and delete a Personal Access Token."""
    auth_service.revoke_pat(ctx, pat_id)
    return ApiResponse(
        success=True,
        message="Personal access token revoked",
        data={"id": str(pat_id), "revoked": True},
    )
