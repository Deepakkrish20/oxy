"""ORM models for reusable Slash Skills and OpenAPI/MCP Action Integrations."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TenantScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.db.models.organization import Organization


class Skill(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Reusable slash command skill (/slug) with markdown prompt instructions."""

    __tablename__ = "skills"
    __table_args__ = (UniqueConstraint("organization_id", "slug", name="uq_skills_org_slug"),)

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, default="", server_default="", nullable=False)
    instructions_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    is_public: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False
    )
    is_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False, index=True
    )
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    organization: Mapped["Organization"] = relationship(back_populates="skills")


class ActionIntegration(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Configured MCP Server, OpenAPI REST tool, or GraphQL external integration."""

    __tablename__ = "action_integrations"
    __table_args__ = (
        UniqueConstraint("organization_id", "name", name="uq_action_integrations_org_name"),
    )

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(
        String(32), default="mcp", server_default="mcp", nullable=False, index=True
    )
    description: Mapped[str] = mapped_column(Text, default="", server_default="", nullable=False)
    endpoint_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    auth_type: Mapped[str] = mapped_column(
        String(32), default="none", server_default="none", nullable=False
    )
    auth_header_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    credentials_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    openapi_spec_json: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    discovered_tools_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, default=list, server_default="[]", nullable=False
    )
    is_public: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False
    )
    is_enabled: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False, index=True
    )
    last_probe_status: Mapped[str | None] = mapped_column(String(40), nullable=True)
    last_probe_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_probe_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    organization: Mapped["Organization"] = relationship(back_populates="action_integrations")
