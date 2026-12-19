"""Tenant-scoped repositories for saved ConnectorConfig and ConnectorSyncRun records."""

import uuid
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import ConnectorConfig, ConnectorSyncRun
from app.db.repositories.base import TenantScopedRepository


class ConnectorConfigRepository(TenantScopedRepository[ConnectorConfig]):
    """Data access layer for tenant-scoped saved external connector configurations."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=ConnectorConfig)

    def get_by_name(self, organization_id: uuid.UUID, name: str) -> ConnectorConfig | None:
        """Look up a connector config by case-insensitive name inside organization_id."""
        stmt = select(ConnectorConfig).where(
            ConnectorConfig.organization_id == organization_id,
            func.lower(ConnectorConfig.name) == name.strip().lower(),
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def list_paginated(
        self,
        organization_id: uuid.UUID,
        knowledge_base_id: uuid.UUID | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[ConnectorConfig], int]:
        """List saved connectors scoped strictly to organization_id and optional KB."""
        filters = [ConnectorConfig.organization_id == organization_id]
        if knowledge_base_id is not None:
            filters.append(ConnectorConfig.knowledge_base_id == knowledge_base_id)

        total = int(
            self.db.execute(
                select(func.count()).select_from(ConnectorConfig).where(*filters)
            ).scalar_one()
        )
        items = list(
            self.db.execute(
                select(ConnectorConfig)
                .where(*filters)
                .order_by(ConnectorConfig.created_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    def list_due_scheduled(self, now_utc: datetime, limit: int = 50) -> list[ConnectorConfig]:
        """Return enabled scheduled connectors whose next_sync_at <= now_utc and not running."""
        stmt = (
            select(ConnectorConfig)
            .where(
                ConnectorConfig.is_enabled.is_(True),
                ConnectorConfig.sync_interval_minutes.is_not(None),
                ConnectorConfig.next_sync_at.is_not(None),
                ConnectorConfig.next_sync_at <= now_utc,
                ConnectorConfig.last_sync_status != "running",
            )
            .order_by(ConnectorConfig.next_sync_at.asc())
            .limit(limit)
        )
        return list(self.db.execute(stmt).scalars().all())


class ConnectorSyncRunRepository(TenantScopedRepository[ConnectorSyncRun]):
    """Data access layer for connector execution logs inside organization scope."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=ConnectorSyncRun)

    def list_by_config(
        self,
        organization_id: uuid.UUID,
        connector_config_id: uuid.UUID,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[ConnectorSyncRun], int]:
        """List recent sync runs for a saved connector in reverse chronological order."""
        filters = [
            ConnectorSyncRun.organization_id == organization_id,
            ConnectorSyncRun.connector_config_id == connector_config_id,
        ]
        total = int(
            self.db.execute(
                select(func.count()).select_from(ConnectorSyncRun).where(*filters)
            ).scalar_one()
        )
        items = list(
            self.db.execute(
                select(ConnectorSyncRun)
                .where(*filters)
                .order_by(ConnectorSyncRun.started_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total
