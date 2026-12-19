"""Organization (tenant) ORM model."""

from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.db.models.agent import Agent
    from app.db.models.audit_log import AuditLog
    from app.db.models.auth_tokens import PersonalAccessToken, ServiceApiKey
    from app.db.models.automation import ScheduledAutomation
    from app.db.models.connector import ConnectorConfig, ConnectorSyncRun
    from app.db.models.conversation import Conversation, Message
    from app.db.models.customize import ActionIntegration, Skill
    from app.db.models.knowledge import Document, DocumentChunk, DocumentSet, KnowledgeBase
    from app.db.models.llm_provider import LLMProviderConfig
    from app.db.models.project import UserProject
    from app.db.models.user import Role, User, UserGroup


class Organization(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Top-level tenant boundary for all enterprise resources."""

    __tablename__ = "organizations"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    settings_json: Mapped[dict[str, Any]] = mapped_column(
        JSON, default=dict, server_default="{}", nullable=False
    )

    roles: Mapped[list["Role"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    users: Mapped[list["User"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    knowledge_bases: Mapped[list["KnowledgeBase"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    documents: Mapped[list["Document"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    document_chunks: Mapped[list["DocumentChunk"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    document_sets: Mapped[list["DocumentSet"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    conversations: Mapped[list["Conversation"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    messages: Mapped[list["Message"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    agents: Mapped[list["Agent"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    connector_configs: Mapped[list["ConnectorConfig"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    connector_sync_runs: Mapped[list["ConnectorSyncRun"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    llm_providers: Mapped[list["LLMProviderConfig"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    user_groups: Mapped[list["UserGroup"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    personal_access_tokens: Mapped[list["PersonalAccessToken"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    service_api_keys: Mapped[list["ServiceApiKey"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    projects: Mapped[list["UserProject"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    skills: Mapped[list["Skill"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    action_integrations: Mapped[list["ActionIntegration"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    scheduled_automations: Mapped[list["ScheduledAutomation"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
    audit_logs: Mapped[list["AuditLog"]] = relationship(
        back_populates="organization", cascade="all, delete-orphan"
    )
