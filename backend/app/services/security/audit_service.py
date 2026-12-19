"""Tenant-scoped audit logging service and stream status inspector."""

import csv
import io
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db.models.audit_log import AuditLog
from app.db.models.organization import Organization
from app.db.models.user import User
from app.schemas.security_audit import (
    ALL_AUDIT_CATEGORIES,
    AuditClassStatus,
    AuditLogEntryResponse,
    AuditLogListResponse,
    AuditStreamStatusResponse,
    SecurityHardeningConfig,
)


class AuditLogService:
    """Records and queries tenant-isolated audit telemetry."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_security_config(self, organization_id: UUID) -> SecurityHardeningConfig:
        org = self._db.execute(
            select(Organization).where(Organization.id == organization_id)
        ).scalar_one_or_none()
        raw = dict((org.settings_json or {}).get("security_hardening") or {}) if org else {}
        return SecurityHardeningConfig(**raw)

    def record_event(
        self,
        *,
        organization_id: UUID,
        actor_email: str | None = None,
        category: str,
        action: str,
        resource_type: str,
        resource_id: str | None = None,
        actor_user_id: UUID | None = None,
        status: str = "success",
        ip_address: str | None = None,
        request_id: str | None = None,
        details: dict[str, Any] | None = None,
        commit: bool = True,
        always_record: bool = False,
    ) -> AuditLog | None:
        """Persist an immutable AuditLog entry when audit logging and tracking are enabled."""
        cfg = self._get_security_config(organization_id)
        if not cfg.audit_logging_enabled and not always_record:
            return None
        if (
            not always_record
            and cfg.audit_event_categories
            and category not in cfg.audit_event_categories
        ):
            return None

        resolved_email = (actor_email or "").strip()
        if not resolved_email and actor_user_id is not None:
            resolved_email = (
                self._db.execute(select(User.email).where(User.id == actor_user_id))
                .scalar_one_or_none()
                or ""
            )
        if not resolved_email:
            resolved_email = "system@workspace.local"

        entry = AuditLog(
            organization_id=organization_id,
            actor_user_id=actor_user_id,
            actor_email=resolved_email[:320],
            category=category[:64],
            action=action[:120],
            resource_type=resource_type[:80],
            resource_id=str(resource_id)[:120] if resource_id is not None else None,
            status=status[:32],
            ip_address=ip_address[:64] if ip_address else None,
            request_id=request_id[:64] if request_id else None,
            details_json=dict(details or {}),
        )
        self._db.add(entry)
        if commit:
            self._db.commit()
            self._db.refresh(entry)
        else:
            self._db.flush()
        return entry

    def _build_filters(
        self,
        organization_id: UUID,
        *,
        category: str | None = None,
        status: str | None = None,
        q: str | None = None,
        days: int = 30,
    ) -> list[Any]:
        since = datetime.now(UTC) - timedelta(days=max(1, days))
        filters: list[Any] = [
            AuditLog.organization_id == organization_id,
            AuditLog.created_at >= since,
        ]
        if category and category != "all":
            filters.append(AuditLog.category == category)
        if status and status != "all":
            filters.append(AuditLog.status == status)
        term = (q or "").strip()
        if term:
            like = f"%{term}%"
            filters.append(
                or_(
                    AuditLog.actor_email.ilike(like),
                    AuditLog.action.ilike(like),
                    AuditLog.resource_type.ilike(like),
                    AuditLog.resource_id.ilike(like),
                    AuditLog.request_id.ilike(like),
                )
            )
        return filters

    def list_logs(
        self,
        organization_id: UUID,
        *,
        category: str | None = None,
        status: str | None = None,
        q: str | None = None,
        days: int = 30,
        limit: int = 50,
        offset: int = 0,
    ) -> AuditLogListResponse:
        """Query filterable, paginated audit log entries for an organization."""
        filters = self._build_filters(
            organization_id,
            category=category,
            status=status,
            q=q,
            days=days,
        )
        total = int(
            self._db.execute(select(func.count(AuditLog.id)).where(*filters)).scalar_one()
        )
        rows = (
            self._db.execute(
                select(AuditLog)
                .where(*filters)
                .order_by(AuditLog.created_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return AuditLogListResponse(
            items=[AuditLogEntryResponse.model_validate(r, from_attributes=True) for r in rows],
            total=total,
            limit=limit,
            offset=offset,
        )

    def get_stream_status(self, organization_id: UUID) -> AuditStreamStatusResponse:
        """Return 24h event telemetry per audit category class for the stream status card."""
        cfg = self._get_security_config(organization_id)
        since_24h = datetime.now(UTC) - timedelta(hours=24)

        rows = self._db.execute(
            select(
                AuditLog.category,
                func.count(AuditLog.id),
                func.max(AuditLog.created_at),
            )
            .where(
                AuditLog.organization_id == organization_id,
                AuditLog.created_at >= since_24h,
            )
            .group_by(AuditLog.category)
        ).all()

        stats_map = {
            str(cat): (int(cnt), last_dt) for cat, cnt, last_dt in rows
        }
        classes: list[AuditClassStatus] = []
        total_24h = 0
        for cat in ALL_AUDIT_CATEGORIES:
            cnt, last_dt = stats_map.get(cat, (0, None))
            total_24h += cnt
            classes.append(
                AuditClassStatus(
                    event_class=cat,
                    enabled=cat in cfg.audit_event_categories,
                    events_last_24h=cnt,
                    last_event_at=last_dt,
                )
            )

        return AuditStreamStatusResponse(
            enabled=cfg.audit_logging_enabled,
            log_format="json",
            retention_days=cfg.audit_retention_days,
            total_events_24h=total_24h,
            classes=classes,
        )

    def export_csv(
        self,
        organization_id: UUID,
        *,
        category: str | None = None,
        status: str | None = None,
        q: str | None = None,
        days: int = 30,
    ) -> str:
        """Serialize matching audit log rows into CSV for compliance export."""
        filters = self._build_filters(
            organization_id,
            category=category,
            status=status,
            q=q,
            days=days,
        )
        rows = (
            self._db.execute(
                select(AuditLog)
                .where(*filters)
                .order_by(AuditLog.created_at.desc())
                .limit(5000)
            )
            .scalars()
            .all()
        )
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "id",
                "timestamp",
                "category",
                "action",
                "actor_email",
                "resource_type",
                "resource_id",
                "status",
                "ip_address",
                "request_id",
            ]
        )
        for row in rows:
            writer.writerow(
                [
                    str(row.id),
                    row.created_at.isoformat() if row.created_at else "",
                    row.category,
                    row.action,
                    row.actor_email,
                    row.resource_type,
                    row.resource_id or "",
                    row.status,
                    row.ip_address or "",
                    row.request_id or "",
                ]
            )
        return buf.getvalue()
