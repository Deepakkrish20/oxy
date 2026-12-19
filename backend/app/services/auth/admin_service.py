"""Admin service for organization users, roles, groups, and service API keys."""

import secrets
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.context import TenantContext
from app.core.exceptions import BadRequestException, NotFoundException
from app.core.security import generate_service_api_key, hash_password
from app.db.models import (
    Role,
    ServiceApiKey,
    User,
    UserGroup,
    UserGroupMembership,
)
from app.services.auth.service import ensure_default_roles
from app.services.security.audit_service import AuditLogService


class AdminAccessService:
    """Tenant-scoped administration service for users, roles, groups, and API keys."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def list_users(self, ctx: TenantContext, *, q: str = "") -> list[dict]:
        """List organization users along with role and group memberships."""
        ensure_default_roles(self.db, ctx.organization_id)
        stmt = (
            select(User)
            .options(
                joinedload(User.role),
                joinedload(User.group_memberships).joinedload(UserGroupMembership.group),
            )
            .where(User.organization_id == ctx.organization_id)
            .order_by(User.created_at.desc())
        )
        users = list(self.db.execute(stmt).unique().scalars().all())
        term = q.strip().lower()
        results: list[dict] = []
        for user in users:
            if term and term not in user.email.lower() and term not in user.full_name.lower():
                continue
            group_names = sorted(
                {m.group.name for m in user.group_memberships if m.group is not None}
            )
            results.append(
                {
                    "id": user.id,
                    "email": user.email,
                    "full_name": user.full_name,
                    "role": (user.role.name if user.role else "member").lower(),
                    "groups": group_names,
                    "is_active": user.is_active,
                    "is_verified": user.is_verified,
                    "last_login_at": user.last_login_at,
                    "created_at": user.created_at,
                }
            )
        return results

    def invite_user(
        self,
        ctx: TenantContext,
        *,
        full_name: str,
        email: str,
        role_name: str = "member",
        password: str | None = None,
    ) -> dict:
        """Provision a new user inside the admin's organization."""
        normalized_email = email.strip().lower()
        if "@" not in normalized_email:
            raise BadRequestException("Valid email address is required.")

        existing = self.db.execute(
            select(User.id).where(
                User.organization_id == ctx.organization_id,
                User.email == normalized_email,
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise BadRequestException("A user with this email already exists in the organization.")

        roles_map = ensure_default_roles(self.db, ctx.organization_id)
        role_key = role_name.strip().lower()
        target_role = roles_map.get(role_key)
        if target_role is None:
            raise BadRequestException(f"Unknown workspace role '{role_name}'.")

        temp_password: str | None = None
        raw_pw = password
        if not raw_pw:
            temp_password = secrets.token_urlsafe(12)
            raw_pw = temp_password

        user = User(
            organization_id=ctx.organization_id,
            email=normalized_email,
            full_name=full_name.strip(),
            hashed_password=hash_password(raw_pw),
            role_id=target_role.id,
            is_active=True,
            is_verified=True,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="user_and_group_management",
            action="user.invited",
            resource_type="user",
            resource_id=str(user.id),
            details={"email": user.email, "role": target_role.name.lower()},
        )
        return {
            "user": {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "role": target_role.name.lower(),
                "groups": [],
                "is_active": user.is_active,
                "is_verified": user.is_verified,
                "last_login_at": user.last_login_at,
                "created_at": user.created_at,
            },
            "temporary_password": temp_password,
        }

    def update_user(
        self,
        ctx: TenantContext,
        *,
        user_id: UUID,
        role_name: str | None = None,
        is_active: bool | None = None,
        full_name: str | None = None,
    ) -> dict:
        """Update role, display name, or active status for an organization user."""
        user = self.db.execute(
            select(User)
            .options(
                joinedload(User.role),
                joinedload(User.group_memberships).joinedload(UserGroupMembership.group),
            )
            .where(User.id == user_id, User.organization_id == ctx.organization_id)
        ).unique().scalar_one_or_none()
        if user is None:
            raise NotFoundException("User not found in this organization.")

        if role_name is not None:
            roles_map = ensure_default_roles(self.db, ctx.organization_id)
            target_role = roles_map.get(role_name.strip().lower())
            if target_role is None:
                raise BadRequestException(f"Unknown workspace role '{role_name}'.")
            user.role_id = target_role.id
            user.role = target_role

        if is_active is not None:
            if user.id == ctx.user_id and not is_active:
                raise BadRequestException("You cannot deactivate your own active admin account.")
            user.is_active = is_active

        if full_name is not None:
            user.full_name = full_name.strip()

        self.db.commit()
        self.db.refresh(user)
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="user_and_group_management",
            action="user.updated",
            resource_type="user",
            resource_id=str(user.id),
            details={
                "role": (user.role.name if user.role else "member").lower(),
                "is_active": user.is_active,
            },
        )
        group_names = sorted({m.group.name for m in user.group_memberships if m.group is not None})
        return {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": (user.role.name if user.role else "member").lower(),
            "groups": group_names,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
            "last_login_at": user.last_login_at,
            "created_at": user.created_at,
        }

    def list_roles(self, ctx: TenantContext) -> list[dict]:
        """List organization roles along with member counts."""
        ensure_default_roles(self.db, ctx.organization_id)
        roles = (
            self.db.execute(
                select(Role)
                .where(Role.organization_id == ctx.organization_id)
                .order_by(Role.name.asc())
            )
            .scalars()
            .all()
        )
        counts = dict(
            self.db.execute(
                select(User.role_id, func.count(User.id))
                .where(User.organization_id == ctx.organization_id)
                .group_by(User.role_id)
            ).all()
        )
        return [
            {
                "id": role.id,
                "name": role.name,
                "description": role.description,
                "permissions": list(role.permissions or []),
                "is_system": role.is_system,
                "user_count": counts.get(role.id, 0),
            }
            for role in roles
        ]

    def create_role(
        self,
        ctx: TenantContext,
        *,
        name: str,
        description: str | None = None,
        permissions: list[str] | None = None,
    ) -> dict:
        """Create a custom RBAC role scoped to the organization."""
        ensure_default_roles(self.db, ctx.organization_id)
        cleaned = name.strip().lower().replace(" ", "_")
        if not cleaned or cleaned in {"admin", "editor", "member"}:
            raise BadRequestException(f"Role name '{name}' is reserved or invalid.")
        exists = self.db.execute(
            select(Role.id).where(Role.organization_id == ctx.organization_id, Role.name == cleaned)
        ).scalar_one_or_none()
        if exists is not None:
            raise BadRequestException(f"Role '{cleaned}' already exists.")

        clean_perms = sorted({str(p).strip() for p in (permissions or []) if str(p).strip()})
        role = Role(
            organization_id=ctx.organization_id,
            name=cleaned,
            description=description.strip() if description else None,
            permissions=clean_perms,
            is_system=False,
        )
        self.db.add(role)
        self.db.commit()
        self.db.refresh(role)
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="user_and_group_management",
            action="role.created",
            resource_type="role",
            resource_id=str(role.id),
            details={"name": role.name, "permissions": clean_perms},
        )
        return {
            "id": role.id,
            "name": role.name,
            "description": role.description,
            "permissions": list(role.permissions or []),
            "is_system": role.is_system,
            "user_count": 0,
        }

    def update_role(
        self,
        ctx: TenantContext,
        *,
        role_id: UUID,
        description: str | None = None,
        permissions: list[str] | None = None,
    ) -> dict:
        """Update permission set or description on an organization RBAC role."""
        role = self.db.execute(
            select(Role).where(Role.id == role_id, Role.organization_id == ctx.organization_id)
        ).scalar_one_or_none()
        if role is None:
            raise NotFoundException("Role not found.")
        if (
            role.name.lower() == "admin"
            and permissions is not None
            and "admin:all" not in permissions
        ):
            raise BadRequestException("The admin system role must retain 'admin:all' permission.")

        if description is not None:
            role.description = description.strip() or None
        if permissions is not None:
            role.permissions = sorted({str(p).strip() for p in permissions if str(p).strip()})

        self.db.commit()
        self.db.refresh(role)
        user_count = int(
            self.db.execute(
                select(func.count(User.id)).where(
                    User.organization_id == ctx.organization_id, User.role_id == role.id
                )
            ).scalar_one()
        )
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="user_and_group_management",
            action="role.permissions_updated",
            resource_type="role",
            resource_id=str(role.id),
            details={"name": role.name, "permissions": list(role.permissions or [])},
        )
        return {
            "id": role.id,
            "name": role.name,
            "description": role.description,
            "permissions": list(role.permissions or []),
            "is_system": role.is_system,
            "user_count": user_count,
        }

    def list_groups(self, ctx: TenantContext) -> list[dict]:
        """List organization user groups with member details."""
        stmt = (
            select(UserGroup)
            .options(joinedload(UserGroup.memberships).joinedload(UserGroupMembership.user))
            .where(UserGroup.organization_id == ctx.organization_id)
            .order_by(UserGroup.name.asc())
        )
        groups = self.db.execute(stmt).unique().scalars().all()
        return [self._serialize_group(g) for g in groups]

    def _serialize_group(self, group: UserGroup) -> dict:
        member_ids = []
        member_emails = []
        for membership in group.memberships:
            if membership.user is not None:
                member_ids.append(membership.user.id)
                member_emails.append(membership.user.email)
        return {
            "id": group.id,
            "name": group.name,
            "description": group.description,
            "member_user_ids": member_ids,
            "member_emails": sorted(member_emails),
            "created_at": group.created_at,
        }

    def create_group(
        self,
        ctx: TenantContext,
        *,
        name: str,
        description: str | None = None,
        user_ids: list[UUID] | None = None,
    ) -> dict:
        """Create a new user group inside the admin's organization."""
        cleaned = name.strip()
        exists = self.db.execute(
            select(UserGroup.id).where(
                UserGroup.organization_id == ctx.organization_id,
                UserGroup.name == cleaned,
            )
        ).scalar_one_or_none()
        if exists is not None:
            raise BadRequestException(f"User group '{cleaned}' already exists.")

        group = UserGroup(
            organization_id=ctx.organization_id,
            name=cleaned,
            description=description.strip() if description else None,
        )
        self.db.add(group)
        self.db.flush()

        if user_ids:
            self._set_group_memberships(ctx, group.id, user_ids)

        self.db.commit()
        refreshed = self.db.execute(
            select(UserGroup)
            .options(joinedload(UserGroup.memberships).joinedload(UserGroupMembership.user))
            .where(UserGroup.id == group.id)
        ).unique().scalar_one()
        return self._serialize_group(refreshed)

    def _set_group_memberships(
        self,
        ctx: TenantContext,
        group_id: UUID,
        user_ids: list[UUID],
    ) -> None:
        unique_ids = list(dict.fromkeys(user_ids))
        if unique_ids:
            valid_ids = set(
                self.db.execute(
                    select(User.id).where(
                        User.organization_id == ctx.organization_id,
                        User.id.in_(unique_ids),
                    )
                )
                .scalars()
                .all()
            )
            if len(valid_ids) != len(unique_ids):
                raise BadRequestException("One or more selected users do not belong to this org.")

        existing = (
            self.db.execute(
                select(UserGroupMembership).where(
                    UserGroupMembership.group_id == group_id,
                    UserGroupMembership.organization_id == ctx.organization_id,
                )
            )
            .scalars()
            .all()
        )
        for row in existing:
            self.db.delete(row)
        self.db.flush()

        for uid in unique_ids:
            self.db.add(
                UserGroupMembership(
                    organization_id=ctx.organization_id,
                    group_id=group_id,
                    user_id=uid,
                )
            )

    def update_group_members(
        self,
        ctx: TenantContext,
        *,
        group_id: UUID,
        user_ids: list[UUID],
    ) -> dict:
        """Replace members of an organization user group."""
        group = self.db.execute(
            select(UserGroup).where(
                UserGroup.id == group_id,
                UserGroup.organization_id == ctx.organization_id,
            )
        ).scalar_one_or_none()
        if group is None:
            raise NotFoundException("User group not found.")

        self._set_group_memberships(ctx, group.id, user_ids)
        self.db.commit()
        refreshed = self.db.execute(
            select(UserGroup)
            .options(joinedload(UserGroup.memberships).joinedload(UserGroupMembership.user))
            .where(UserGroup.id == group.id)
        ).unique().scalar_one()
        return self._serialize_group(refreshed)

    def delete_group(self, ctx: TenantContext, group_id: UUID) -> None:
        """Delete an organization user group."""
        group = self.db.execute(
            select(UserGroup).where(
                UserGroup.id == group_id,
                UserGroup.organization_id == ctx.organization_id,
            )
        ).scalar_one_or_none()
        if group is None:
            raise NotFoundException("User group not found.")
        self.db.delete(group)
        self.db.commit()

    def list_service_keys(self, ctx: TenantContext) -> list[ServiceApiKey]:
        """List service account API keys inside the admin's organization."""
        stmt = (
            select(ServiceApiKey)
            .where(ServiceApiKey.organization_id == ctx.organization_id)
            .order_by(ServiceApiKey.created_at.desc())
        )
        return list(self.db.execute(stmt).scalars().all())

    def create_service_key(
        self,
        ctx: TenantContext,
        *,
        name: str,
        role: str = "member",
    ) -> dict:
        """Create a service account API key returning the raw key once."""
        role_key = role.strip().lower()
        if role_key not in {"admin", "editor", "member"}:
            raise BadRequestException("Service key role must be 'admin', 'editor', or 'member'.")

        raw_key, key_hash, display = generate_service_api_key()
        key = ServiceApiKey(
            organization_id=ctx.organization_id,
            created_by_user_id=ctx.user_id,
            name=name.strip(),
            key_display=display,
            key_hash=key_hash,
            role=role_key,
            is_active=True,
        )
        self.db.add(key)
        self.db.commit()
        self.db.refresh(key)
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="credential_access",
            action="service_key.created",
            resource_type="service_api_key",
            resource_id=str(key.id),
            details={"name": key.name, "role": key.role},
        )
        return {
            "id": key.id,
            "name": key.name,
            "key_display": key.key_display,
            "role": key.role,
            "is_active": key.is_active,
            "last_used_at": key.last_used_at,
            "created_at": key.created_at,
            "raw_key": raw_key,
        }

    def revoke_service_key(self, ctx: TenantContext, key_id: UUID) -> None:
        """Delete/revoke an organization service account API key."""
        key = self.db.execute(
            select(ServiceApiKey).where(
                ServiceApiKey.id == key_id,
                ServiceApiKey.organization_id == ctx.organization_id,
            )
        ).scalar_one_or_none()
        if key is None:
            raise NotFoundException("Service API key not found.")
        self.db.delete(key)
        self.db.commit()
        AuditLogService(self.db).record_event(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            category="credential_access",
            action="service_key.revoked",
            resource_type="service_api_key",
            resource_id=str(key_id),
        )
