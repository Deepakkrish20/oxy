"""ConnectorConfig and ConnectorSyncRun ORM models for saved & scheduled syncs."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TenantScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.db.models.knowledge import KnowledgeBase
    from app.db.models.organization import Organization


class ConnectorConfig(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Saved external data-source integration bound to a tenant KnowledgeBase."""

    __tablename__ = "connector_configs"
    __table_args__ = (
        UniqueConstraint("organization_id", "name", name="uq_connector_configs_org_name"),
    )

    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    connector_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    config_json: Mapped[dict[str, Any]] = mapped_column(
        "config", JSON, default=dict, nullable=False
    )
    credentials_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    sync_interval_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    last_sync_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    next_sync_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )
    last_sync_status: Mapped[str] = mapped_column(
        String(40), default="idle", nullable=False, index=True
    )
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    organization: Mapped["Organization"] = relationship(back_populates="connector_configs")
    knowledge_base: Mapped["KnowledgeBase"] = relationship()
    sync_runs: Mapped[list["ConnectorSyncRun"]] = relationship(
        back_populates="connector_config",
        cascade="all, delete-orphan",
        order_by="ConnectorSyncRun.started_at.desc()",
    )


class ConnectorSyncRun(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Execution history and audit metrics for manual and scheduled connector syncs."""

    __tablename__ = "connector_sync_runs"

    connector_config_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("connector_configs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    trigger_type: Mapped[str] = mapped_column(String(32), default="manual", nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="running", nullable=False, index=True)
    items_fetched: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    items_synced: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    items_skipped: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    organization: Mapped["Organization"] = relationship(back_populates="connector_sync_runs")
    connector_config: Mapped["ConnectorConfig"] = relationship(back_populates="sync_runs")
