"""Schemas for organization security hardening policies, SSRF rules, and audit logs."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

AuditEventCategory = Literal[
    "authentication",
    "user_and_group_management",
    "configuration",
    "credential_access",
    "data_export",
    "chat",
    "search",
    "llm_gateway",
    "file_download",
]

ALL_AUDIT_CATEGORIES: tuple[AuditEventCategory, ...] = (
    "authentication",
    "user_and_group_management",
    "configuration",
    "credential_access",
    "data_export",
    "chat",
    "search",
    "llm_gateway",
    "file_download",
)

IncognitoAvailability = Literal["off", "everyone", "groups"]
IncognitoRecordMode = Literal["usage_only", "full_history"]
QueryHistoryType = Literal["normal", "anonymized", "disabled"]
SSRFProtectionLevel = Literal[
    "validate_all", "validate_llm", "allow_private_network", "disabled"
]


class SecurityHardeningConfig(BaseModel):
    """Organization-wide security, password complexity, session, privacy, SSRF, and audit rules."""

    # Authentication & Identity
    track_external_idp_expiry: bool = True
    allow_same_provider_subject_relink: bool = False
    invite_only_enabled: bool = False
    valid_email_domains: list[str] = Field(default_factory=list)
    password_auth_enabled: bool = True

    # Password Complexity Policy
    password_min_length: int = Field(default=8, ge=6, le=128)
    password_max_length: int = Field(default=64, ge=8, le=256)
    password_require_uppercase: bool = False
    password_require_lowercase: bool = True
    password_require_digit: bool = False
    password_require_special_char: bool = False

    # Admin & Privacy Controls
    user_directory_admin_only: bool = False
    incognito_availability: IncognitoAvailability = "everyone"
    incognito_record_mode: IncognitoRecordMode = "usage_only"
    query_history_type: QueryHistoryType = "normal"
    mask_credential_prefix: bool = True
    allow_connector_group_restrictions: bool = True
    session_timeout_minutes: int = Field(default=1440, ge=15, le=43200)

    # Network Safety & SSRF
    llm_custom_config_env_injection: bool = False
    ssrf_protection_level: SSRFProtectionLevel = "validate_all"

    # Audit Stream Configuration
    audit_logging_enabled: bool = True
    audit_event_categories: list[AuditEventCategory] = Field(
        default_factory=lambda: [
            "authentication",
            "user_and_group_management",
            "configuration",
            "credential_access",
            "data_export",
        ]
    )
    audit_include_query_text: bool = False
    audit_retention_days: int = Field(default=90, ge=0, le=3650)


class SecurityHardeningUpdateRequest(BaseModel):
    """Partial patch for workspace security hardening configuration."""

    track_external_idp_expiry: bool | None = None
    allow_same_provider_subject_relink: bool | None = None
    invite_only_enabled: bool | None = None
    valid_email_domains: list[str] | None = None
    password_auth_enabled: bool | None = None

    password_min_length: int | None = Field(default=None, ge=6, le=128)
    password_max_length: int | None = Field(default=None, ge=8, le=256)
    password_require_uppercase: bool | None = None
    password_require_lowercase: bool | None = None
    password_require_digit: bool | None = None
    password_require_special_char: bool | None = None

    user_directory_admin_only: bool | None = None
    incognito_availability: IncognitoAvailability | None = None
    incognito_record_mode: IncognitoRecordMode | None = None
    query_history_type: QueryHistoryType | None = None
    mask_credential_prefix: bool | None = None
    allow_connector_group_restrictions: bool | None = None
    session_timeout_minutes: int | None = Field(default=None, ge=15, le=43200)

    llm_custom_config_env_injection: bool | None = None
    ssrf_protection_level: SSRFProtectionLevel | None = None

    audit_logging_enabled: bool | None = None
    audit_event_categories: list[AuditEventCategory] | None = None
    audit_include_query_text: bool | None = None
    audit_retention_days: int | None = Field(default=None, ge=0, le=3650)


class AuditLogEntryResponse(BaseModel):
    """Serialized immutable audit event record."""

    id: UUID
    actor_user_id: UUID | None = None
    actor_email: str
    category: str
    action: str
    resource_type: str
    resource_id: str | None = None
    status: str
    ip_address: str | None = None
    request_id: str | None = None
    details_json: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class AuditLogListResponse(BaseModel):
    """Paginated audit log explorer response."""

    items: list[AuditLogEntryResponse] = Field(default_factory=list)
    total: int = 0
    limit: int = 50
    offset: int = 0


class AuditClassStatus(BaseModel):
    """Per-category 24-hour audit stream health status."""

    event_class: str
    enabled: bool
    events_last_24h: int = 0
    last_event_at: datetime | None = None


class AuditStreamStatusResponse(BaseModel):
    """Structured audit telemetry status card matching Onyx AuditLogsSection."""

    enabled: bool
    log_format: str = "json"
    retention_days: int = 90
    total_events_24h: int = 0
    classes: list[AuditClassStatus] = Field(default_factory=list)
