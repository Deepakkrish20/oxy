"""Pydantic request and response schemas for Auth, PATs, Groups, Roles, and Service API Keys."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    """Self-service registration request."""

    full_name: str = Field(..., min_length=2, max_length=255)
    email: str = Field(..., min_length=3, max_length=320)
    password: str = Field(..., min_length=8, max_length=128)
    organization_name: str | None = Field(default=None, min_length=2, max_length=255)
    organization_slug: str | None = Field(default=None, min_length=2, max_length=120)


class LoginRequest(BaseModel):
    """Email + password sign-in request."""

    email: str = Field(..., min_length=3, max_length=320)
    password: str = Field(..., min_length=1, max_length=128)
    organization_slug: str | None = Field(default=None, min_length=2, max_length=120)


class RefreshTokenRequest(BaseModel):
    """Refresh token rotation request."""

    refresh_token: str = Field(..., min_length=10)


class ProfileUpdateRequest(BaseModel):
    """Self-service profile update payload."""

    full_name: str = Field(..., min_length=2, max_length=255)


class PasswordChangeRequest(BaseModel):
    """Self-service password update payload."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserProfileResponse(BaseModel):
    """Authenticated user profile representation."""

    id: UUID
    organization_id: UUID
    organization_name: str
    organization_slug: str
    email: str
    full_name: str
    role: str
    permissions: list[str] = Field(default_factory=list)
    is_active: bool
    is_verified: bool
    is_dev_context: bool = False
    last_login_at: datetime | None = None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    """Login / register / refresh response carrying JWTs and user profile."""

    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfileResponse


class CreatePatRequest(BaseModel):
    """Create Personal Access Token payload."""

    name: str = Field(..., min_length=2, max_length=120)
    expires_in_days: int | None = Field(default=90, ge=1, le=3650)


class PersonalAccessTokenSummary(BaseModel):
    """Masked PAT summary returned in list views."""

    id: UUID
    name: str
    token_display: str
    expires_at: datetime | None = None
    last_used_at: datetime | None = None
    is_revoked: bool
    created_at: datetime


class CreatePatResponse(PersonalAccessTokenSummary):
    """One-time PAT creation response containing plaintext secret once."""

    raw_token: str


class AdminInviteUserRequest(BaseModel):
    """Admin request to provision or invite a workspace user."""

    full_name: str = Field(..., min_length=2, max_length=255)
    email: str = Field(..., min_length=3, max_length=320)
    role_name: str = Field(default="member", min_length=2, max_length=80)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class AdminUpdateUserRequest(BaseModel):
    """Admin request to adjust a user's role, display name, or active state."""

    role_name: str | None = Field(default=None, min_length=2, max_length=80)
    is_active: bool | None = None
    full_name: str | None = Field(default=None, min_length=2, max_length=255)


class AdminUserSummary(BaseModel):
    """Admin user table row representation."""

    id: UUID
    email: str
    full_name: str
    role: str
    groups: list[str] = Field(default_factory=list)
    is_active: bool
    is_verified: bool
    last_login_at: datetime | None = None
    created_at: datetime


class AdminInviteUserResponse(BaseModel):
    """Admin user creation response with optional generated temporary password."""

    user: AdminUserSummary
    temporary_password: str | None = None


class RoleSummary(BaseModel):
    """Organization RBAC role entry."""

    id: UUID
    name: str
    description: str | None = None
    permissions: list[str] = Field(default_factory=list)
    is_system: bool
    user_count: int = 0


class CreateRoleRequest(BaseModel):
    """Create a custom RBAC role inside an organization."""

    name: str = Field(..., min_length=2, max_length=60)
    description: str | None = Field(default=None, max_length=255)
    permissions: list[str] = Field(default_factory=list)


class UpdateRoleRequest(BaseModel):
    """Update description or permission strings on an organization RBAC role."""

    description: str | None = Field(default=None, max_length=255)
    permissions: list[str] | None = None


class CreateUserGroupRequest(BaseModel):
    """Create a user group inside the organization."""

    name: str = Field(..., min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=255)
    user_ids: list[UUID] = Field(default_factory=list)


class UpdateUserGroupMembersRequest(BaseModel):
    """Replace group membership list for an organization group."""

    user_ids: list[UUID] = Field(default_factory=list)


class UserGroupSummary(BaseModel):
    """Organization user group with member identifiers."""

    id: UUID
    name: str
    description: str | None = None
    member_user_ids: list[UUID] = Field(default_factory=list)
    member_emails: list[str] = Field(default_factory=list)
    created_at: datetime


class CreateServiceKeyRequest(BaseModel):
    """Create an organization service account API key."""

    name: str = Field(..., min_length=2, max_length=120)
    role: str = Field(default="member", min_length=2, max_length=64)


class ServiceKeySummary(BaseModel):
    """Masked service API key summary."""

    id: UUID
    name: str
    key_display: str
    role: str
    is_active: bool
    last_used_at: datetime | None = None
    created_at: datetime


class UserPreferencesConfig(BaseModel):
    """Per-user appearance and personal AI chat preferences."""

    theme: str = "dark"
    transcript_width: str = "standard"
    interface_font: str = "inter"
    response_font: str = "inter"
    smooth_streaming: bool = True
    default_provider: str | None = None
    default_model: str | None = None
    default_temperature: float = Field(default=0.2, ge=0.0, le=2.0)
    default_reasoning_effort: str = "medium"
    custom_instructions: str = Field(default="", max_length=4000)
    memories_enabled: bool = True


class UserPreferencesUpdateRequest(BaseModel):
    """Partial update to personal appearance or chat preferences."""

    theme: str | None = None
    transcript_width: str | None = None
    interface_font: str | None = None
    response_font: str | None = None
    smooth_streaming: bool | None = None
    default_provider: str | None = None
    default_model: str | None = None
    default_temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    default_reasoning_effort: str | None = None
    custom_instructions: str | None = Field(default=None, max_length=4000)
    memories_enabled: bool | None = None


class CreateServiceKeyResponse(ServiceKeySummary):
    """One-time service API key creation response returning plaintext secret once."""

    raw_key: str
