"""Security hardening configuration & policy validation service."""

import re
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestException, NotFoundException
from app.db.models.organization import Organization
from app.schemas.security_audit import SecurityHardeningConfig, SecurityHardeningUpdateRequest
from app.services.security.audit_service import AuditLogService

SPECIAL_PASSWORD_CHARS = set("!@#$%^&*()_+-=[]{}|;:,.<>?")


class SecurityHardeningService:
    """Manages workspace authentication lockdown, password policy, privacy, and SSRF controls."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_org(self, organization_id: UUID) -> Organization:
        org = self._db.execute(
            select(Organization).where(Organization.id == organization_id)
        ).scalar_one_or_none()
        if org is None:
            raise NotFoundException("Organization not found.")
        return org

    def get_config(self, organization_id: UUID) -> SecurityHardeningConfig:
        """Return merged workspace security hardening configuration."""
        org = self._get_org(organization_id)
        raw = dict((org.settings_json or {}).get("security_hardening") or {})
        return SecurityHardeningConfig(**raw)

    def update_config(
        self,
        organization_id: UUID,
        patch: SecurityHardeningUpdateRequest,
        *,
        actor_email: str | None = None,
        actor_user_id: UUID | None = None,
        ip_address: str | None = None,
        request_id: str | None = None,
    ) -> SecurityHardeningConfig:
        """Persist partial updates to workspace security settings and emit an audit event."""
        org = self._get_org(organization_id)
        current = self.get_config(organization_id).model_dump(mode="json")
        updates = patch.model_dump(exclude_unset=True)

        if "valid_email_domains" in updates and updates["valid_email_domains"] is not None:
            cleaned_domains: list[str] = []
            for dom in updates["valid_email_domains"]:
                norm = str(dom).strip().lower().lstrip("@")
                if norm and "." in norm and norm not in cleaned_domains:
                    cleaned_domains.append(norm)
            updates["valid_email_domains"] = cleaned_domains

        current.update(updates)
        if current.get("password_max_length", 64) < current.get("password_min_length", 8):
            raise BadRequestException(
                "Maximum password length must be greater than or equal to minimum length."
            )

        validated = SecurityHardeningConfig(**current)
        org_settings = dict(org.settings_json or {})
        org_settings["security_hardening"] = validated.model_dump(mode="json")
        org.settings_json = org_settings
        self._db.commit()
        self._db.refresh(org)

        AuditLogService(self._db).record_event(
            organization_id=organization_id,
            actor_user_id=actor_user_id,
            actor_email=actor_email,
            category="configuration",
            action="security_policy.updated",
            resource_type="security_hardening",
            resource_id=str(organization_id),
            ip_address=ip_address,
            request_id=request_id,
            details={"updated_keys": sorted(updates.keys())},
            always_record=True,
        )
        return validated

    @staticmethod
    def validate_password(password: str, cfg: SecurityHardeningConfig) -> None:
        """Validate a password against organization complexity policy."""
        if len(password) < cfg.password_min_length:
            raise BadRequestException(
                f"Password must be at least {cfg.password_min_length} characters long."
            )
        if len(password) > cfg.password_max_length:
            raise BadRequestException(
                f"Password must not exceed {cfg.password_max_length} characters."
            )
        if cfg.password_require_uppercase and not re.search(r"[A-Z]", password):
            raise BadRequestException("Password must contain at least one uppercase letter.")
        if cfg.password_require_lowercase and not re.search(r"[a-z]", password):
            raise BadRequestException("Password must contain at least one lowercase letter.")
        if cfg.password_require_digit and not re.search(r"\d", password):
            raise BadRequestException("Password must contain at least one number.")
        if cfg.password_require_special_char and not any(
            ch in SPECIAL_PASSWORD_CHARS for ch in password
        ):
            raise BadRequestException(
                "Password must contain at least one special character (!@#$%^&*...)."
            )

    @staticmethod
    def validate_email_domain(email: str, cfg: SecurityHardeningConfig) -> None:
        """Enforce allowed email domain allowlist when configured."""
        if not cfg.valid_email_domains:
            return
        domain = email.split("@", 1)[-1].strip().lower()
        allowed = {d.strip().lower().lstrip("@") for d in cfg.valid_email_domains if d.strip()}
        if allowed and domain not in allowed:
            raise BadRequestException(
                f"Email domain '{domain}' is not allowed in this workspace."
            )
