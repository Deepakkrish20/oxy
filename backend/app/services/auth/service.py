"""Core authentication, registration, profile, and Personal Access Token service."""

import re
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.core.exceptions import (
    BadRequestException,
    ForbiddenException,
    NotFoundException,
    UnauthorizedException,
)
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_pat_token,
    hash_password,
    verify_password,
)
from app.db.models import Organization, PersonalAccessToken, Role, User
from app.services.security.audit_service import AuditLogService
from app.services.security.hardening_service import SecurityHardeningService

_DEV_USER_EMAIL = "dev@local.enterprise.ai"

DEFAULT_ROLE_PERMISSIONS: dict[str, tuple[str, list[str]]] = {
    "admin": (
        "Full workspace administrator access",
        [
            "admin:all",
            "users:manage",
            "groups:manage",
            "keys:manage",
            "providers:manage",
            "connectors:manage",
            "documents:write",
            "chat:use",
        ],
    ),
    "editor": (
        "Manage knowledge bases, documents, agents, and chat",
        [
            "connectors:manage",
            "documents:write",
            "agents:manage",
            "chat:use",
        ],
    ),
    "member": (
        "Standard workspace chat and retrieval access",
        [
            "chat:use",
            "documents:read",
        ],
    ),
}


def ensure_default_roles(db: Session, organization_id: UUID) -> dict[str, Role]:
    """Ensure baseline admin/editor/member roles exist for an organization."""
    existing = (
        db.execute(select(Role).where(Role.organization_id == organization_id)).scalars().all()
    )
    by_name = {role.name.lower(): role for role in existing}
    changed = False
    for role_name, (desc, perms) in DEFAULT_ROLE_PERMISSIONS.items():
        if role_name not in by_name:
            role = Role(
                organization_id=organization_id,
                name=role_name,
                description=desc,
                permissions=perms,
                is_system=True,
            )
            db.add(role)
            db.flush()
            by_name[role_name] = role
            changed = True
    if changed:
        db.flush()
    return by_name


def _slugify(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return cleaned[:100] or "workspace"


def _normalize_email(email: str) -> str:
    normalized = email.strip().lower()
    if "@" not in normalized or "." not in normalized.split("@", 1)[-1]:
        raise BadRequestException("Please provide a valid email address.")
    return normalized


class AuthService:
    """Service layer handling registration, login, tokens, user profile, and PATs."""

    def __init__(self, db: Session, settings: Settings | None = None) -> None:
        self.db = db
        self.settings = settings or get_settings()

    def _build_profile(
        self,
        user: User,
        org: Organization,
        *,
        override_role: str | None = None,
    ) -> dict:
        role_name = override_role or (user.role.name if user.role else "member")
        permissions: list[str] = []
        if user.role and isinstance(user.role.permissions, list) and user.role.permissions:
            permissions = list(user.role.permissions)
        elif role_name.lower() in DEFAULT_ROLE_PERMISSIONS:
            permissions = list(DEFAULT_ROLE_PERMISSIONS[role_name.lower()][1])

        return {
            "id": user.id,
            "organization_id": org.id,
            "organization_name": org.name,
            "organization_slug": org.slug,
            "email": user.email,
            "full_name": user.full_name,
            "role": role_name.lower(),
            "permissions": permissions,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
            "is_dev_context": user.email == _DEV_USER_EMAIL,
            "last_login_at": user.last_login_at,
            "created_at": user.created_at,
        }

    def _issue_tokens(self, user: User, org: Organization) -> dict:
        role_name = (user.role.name if user.role else "member").lower()
        claims = {
            "org_id": str(org.id),
            "role": role_name,
            "email": user.email,
        }
        access_token = create_access_token(subject=str(user.id), claims=claims)
        refresh_token = create_refresh_token(subject=str(user.id), claims={"org_id": str(org.id)})
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": self.settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            "user": self._build_profile(user, org),
        }

    def _resolve_target_org_for_signup(
        self,
        organization_name: str | None,
        organization_slug: str | None,
    ) -> Organization:
        if organization_slug:
            slug = _slugify(organization_slug)
            org = self.db.execute(
                select(Organization).where(Organization.slug == slug)
            ).scalar_one_or_none()
            if org is None:
                org = Organization(
                    name=(organization_name or slug.replace("-", " ").title()).strip(),
                    slug=slug,
                )
                self.db.add(org)
                self.db.flush()
            return org

        if organization_name:
            base_slug = _slugify(organization_name)
            candidate_slug = base_slug
            suffix = 1
            while (
                self.db.execute(
                    select(Organization.id).where(Organization.slug == candidate_slug)
                ).scalar_one_or_none()
                is not None
            ):
                suffix += 1
                candidate_slug = f"{base_slug[:90]}-{suffix}"
            org = Organization(name=organization_name.strip(), slug=candidate_slug)
            self.db.add(org)
            self.db.flush()
            return org

        default_slug = (
            "local-dev-org"
            if self.settings.ALLOW_UNAUTHENTICATED_DEV_CONTEXT
            and self.settings.APP_ENV == "development"
            else "default-workspace"
        )
        org = self.db.execute(
            select(Organization).where(Organization.slug == default_slug)
        ).scalar_one_or_none()
        if org is None:
            org = self.db.execute(
                select(Organization).order_by(Organization.created_at.asc())
            ).scalars().first()
        if org is None:
            org = Organization(name="CUBE Workspace", slug=default_slug)
            self.db.add(org)
            self.db.flush()
        return org

    def register(
        self,
        *,
        full_name: str,
        email: str,
        password: str,
        organization_name: str | None = None,
        organization_slug: str | None = None,
    ) -> dict:
        """Create a user account; first non-dev user in an organization becomes admin."""
        normalized_email = _normalize_email(email)
        org = self._resolve_target_org_for_signup(organization_name, organization_slug)

        existing = self.db.execute(
            select(User.id).where(
                User.organization_id == org.id,
                User.email == normalized_email,
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise BadRequestException("An account with this email already exists in the workspace.")

        roles_map = ensure_default_roles(self.db, org.id)
        real_user_count = self.db.execute(
            select(func.count(User.id)).where(
                User.organization_id == org.id,
                User.email != _DEV_USER_EMAIL,
            )
        ).scalar_one()

        sec_cfg = SecurityHardeningService(self.db).get_config(org.id)
        if real_user_count > 0:
            if not sec_cfg.password_auth_enabled:
                raise ForbiddenException("Password-based registration is disabled by admin policy.")
            if sec_cfg.invite_only_enabled:
                raise ForbiddenException(
                    "Workspace registration is invite-only. Ask an administrator to invite you."
                )
        SecurityHardeningService.validate_email_domain(normalized_email, sec_cfg)
        SecurityHardeningService.validate_password(password, sec_cfg)

        assigned_role = roles_map["admin"] if real_user_count == 0 else roles_map["member"]
        user = User(
            organization_id=org.id,
            email=normalized_email,
            full_name=full_name.strip(),
            hashed_password=hash_password(password),
            role_id=assigned_role.id,
            is_active=True,
            is_verified=True,
            last_login_at=datetime.now(UTC),
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        user.role = assigned_role
        AuditLogService(self.db).record_event(
            organization_id=org.id,
            actor_user_id=user.id,
            actor_email=user.email,
            category="authentication",
            action="user.registered",
            resource_type="user",
            resource_id=str(user.id),
            details={"role": assigned_role.name.lower()},
        )
        return self._issue_tokens(user, org)

    def login(
        self,
        *,
        email: str,
        password: str,
        organization_slug: str | None = None,
    ) -> dict:
        """Authenticate an active user with Argon2id password verification."""
        normalized_email = _normalize_email(email)
        stmt = (
            select(User)
            .options(joinedload(User.role), joinedload(User.organization))
            .where(User.email == normalized_email)
        )
        if organization_slug:
            stmt = stmt.join(Organization).where(Organization.slug == _slugify(organization_slug))

        users = self.db.execute(stmt).scalars().all()
        if not users:
            raise UnauthorizedException("Invalid email or password.")

        matched_user: User | None = None
        for candidate in users:
            if verify_password(password, candidate.hashed_password):
                matched_user = candidate
                break

        if matched_user is None:
            for candidate in users:
                AuditLogService(self.db).record_event(
                    organization_id=candidate.organization_id,
                    actor_user_id=candidate.id,
                    actor_email=candidate.email,
                    category="authentication",
                    action="user.login_failed",
                    resource_type="session",
                    status="denied",
                )
            raise UnauthorizedException("Invalid email or password.")
        if not matched_user.is_active or not matched_user.organization.is_active:
            raise ForbiddenException("This account or organization has been disabled.")

        sec_cfg = SecurityHardeningService(self.db).get_config(matched_user.organization_id)
        if not sec_cfg.password_auth_enabled:
            raise ForbiddenException(
                "Password login has been locked down by workspace security policy."
            )

        matched_user.last_login_at = datetime.now(UTC)
        self.db.commit()
        self.db.refresh(matched_user)
        AuditLogService(self.db).record_event(
            organization_id=matched_user.organization_id,
            actor_user_id=matched_user.id,
            actor_email=matched_user.email,
            category="authentication",
            action="user.logged_in",
            resource_type="session",
            resource_id=str(matched_user.id),
        )
        return self._issue_tokens(matched_user, matched_user.organization)

    def refresh(self, refresh_token: str) -> dict:
        """Validate a refresh JWT and issue fresh access + refresh tokens."""
        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise UnauthorizedException("Invalid refresh token.")

        try:
            user_id = UUID(str(payload["sub"]))
            org_id = UUID(str(payload["org_id"]))
        except (KeyError, ValueError, TypeError) as exc:
            raise UnauthorizedException("Malformed refresh token claims.") from exc

        user = self.db.execute(
            select(User)
            .options(joinedload(User.role), joinedload(User.organization))
            .where(User.id == user_id, User.organization_id == org_id)
        ).scalar_one_or_none()
        if user is None or not user.is_active or not user.organization.is_active:
            raise UnauthorizedException("Account session is no longer valid.")

        return self._issue_tokens(user, user.organization)

    def get_current_profile(self, ctx: TenantContext) -> dict:
        """Return the authenticated user's profile and organization metadata."""
        user = self.db.execute(
            select(User)
            .options(joinedload(User.role), joinedload(User.organization))
            .where(User.id == ctx.user_id, User.organization_id == ctx.organization_id)
        ).scalar_one_or_none()
        if user is None:
            raise NotFoundException("User account not found.")
        return self._build_profile(user, user.organization, override_role=ctx.role)

    def update_current_profile(self, ctx: TenantContext, *, full_name: str) -> dict:
        """Update the authenticated user's display name."""
        user = self.db.execute(
            select(User)
            .options(joinedload(User.role), joinedload(User.organization))
            .where(User.id == ctx.user_id, User.organization_id == ctx.organization_id)
        ).scalar_one_or_none()
        if user is None:
            raise NotFoundException("User account not found.")
        user.full_name = full_name.strip()
        self.db.commit()
        self.db.refresh(user)
        return self._build_profile(user, user.organization, override_role=ctx.role)

    def change_password(
        self,
        ctx: TenantContext,
        *,
        current_password: str,
        new_password: str,
    ) -> None:
        """Change password after verifying existing password."""
        user = self.db.execute(
            select(User).where(
                User.id == ctx.user_id, User.organization_id == ctx.organization_id
            )
        ).scalar_one_or_none()
        if user is None:
            raise NotFoundException("User account not found.")
        if user.email == _DEV_USER_EMAIL:
            raise BadRequestException(
                "Password change is not applicable to the local dev placeholder user."
            )
        if not verify_password(current_password, user.hashed_password):
            raise UnauthorizedException("Current password is incorrect.")
        sec_cfg = SecurityHardeningService(self.db).get_config(ctx.organization_id)
        SecurityHardeningService.validate_password(new_password, sec_cfg)
        user.hashed_password = hash_password(new_password)
        self.db.commit()
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            actor_email=user.email,
            category="authentication",
            action="user.password_changed",
            resource_type="user",
            resource_id=str(user.id),
        )

    def list_pats(self, ctx: TenantContext) -> list[PersonalAccessToken]:
        """List non-revoked and revoked Personal Access Tokens owned by the current user."""
        stmt = (
            select(PersonalAccessToken)
            .where(
                PersonalAccessToken.organization_id == ctx.organization_id,
                PersonalAccessToken.user_id == ctx.user_id,
            )
            .order_by(PersonalAccessToken.created_at.desc())
        )
        return list(self.db.execute(stmt).scalars().all())

    def create_pat(
        self,
        ctx: TenantContext,
        *,
        name: str,
        expires_in_days: int | None,
    ) -> dict:
        """Create a Personal Access Token returning the plaintext token once."""
        raw_token, token_hash, display = generate_pat_token()
        expires_at = (
            datetime.now(UTC) + timedelta(days=expires_in_days)
            if expires_in_days is not None
            else None
        )
        pat = PersonalAccessToken(
            organization_id=ctx.organization_id,
            user_id=ctx.user_id,
            name=name.strip(),
            token_display=display,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        self.db.add(pat)
        self.db.commit()
        self.db.refresh(pat)
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="credential_access",
            action="pat.created",
            resource_type="personal_access_token",
            resource_id=str(pat.id),
            details={"name": pat.name},
        )
        return {
            "id": pat.id,
            "name": pat.name,
            "token_display": pat.token_display,
            "expires_at": pat.expires_at,
            "last_used_at": pat.last_used_at,
            "is_revoked": pat.is_revoked,
            "created_at": pat.created_at,
            "raw_token": raw_token,
        }

    def revoke_pat(self, ctx: TenantContext, pat_id: UUID) -> None:
        """Revoke or delete a Personal Access Token owned by the current user."""
        pat = self.db.execute(
            select(PersonalAccessToken).where(
                PersonalAccessToken.id == pat_id,
                PersonalAccessToken.organization_id == ctx.organization_id,
                PersonalAccessToken.user_id == ctx.user_id,
            )
        ).scalar_one_or_none()
        if pat is None:
            raise NotFoundException("Personal access token not found.")
        self.db.delete(pat)
        self.db.commit()
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="credential_access",
            action="pat.revoked",
            resource_type="personal_access_token",
            resource_id=str(pat_id),
        )
