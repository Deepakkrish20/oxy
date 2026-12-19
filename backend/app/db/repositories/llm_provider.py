"""Tenant-scoped repository for persisted LLM provider configurations."""

import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.models.llm_provider import LLMProviderConfig
from app.db.repositories.base import TenantScopedRepository


class LLMProviderRepository(TenantScopedRepository[LLMProviderConfig]):
    """CRUD and priority-ordered queries strictly scoped by organization_id."""

    def __init__(self, db: Session) -> None:
        super().__init__(db, LLMProviderConfig)

    def list_by_org_ordered(self, organization_id: uuid.UUID) -> list[LLMProviderConfig]:
        """List all providers for an organization, default & highest priority first."""
        stmt = (
            select(LLMProviderConfig)
            .where(LLMProviderConfig.organization_id == organization_id)
            .order_by(
                LLMProviderConfig.is_default.desc(),
                LLMProviderConfig.priority.asc(),
                LLMProviderConfig.created_at.asc(),
            )
        )
        return list(self.db.execute(stmt).scalars().all())

    def list_active_by_org(self, organization_id: uuid.UUID) -> list[LLMProviderConfig]:
        """Return active provider configurations ordered by default + failover priority."""
        stmt = (
            select(LLMProviderConfig)
            .where(
                LLMProviderConfig.organization_id == organization_id,
                LLMProviderConfig.is_active.is_(True),
            )
            .order_by(
                LLMProviderConfig.is_default.desc(),
                LLMProviderConfig.priority.asc(),
                LLMProviderConfig.created_at.asc(),
            )
        )
        return list(self.db.execute(stmt).scalars().all())

    def get_by_name(self, organization_id: uuid.UUID, name: str) -> LLMProviderConfig | None:
        """Fetch a tenant provider configuration by unique display name."""
        stmt = select(LLMProviderConfig).where(
            LLMProviderConfig.organization_id == organization_id,
            LLMProviderConfig.name == name,
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def get_default(self, organization_id: uuid.UUID) -> LLMProviderConfig | None:
        """Return the active default provider config if explicitly designated."""
        stmt = select(LLMProviderConfig).where(
            LLMProviderConfig.organization_id == organization_id,
            LLMProviderConfig.is_active.is_(True),
            LLMProviderConfig.is_default.is_(True),
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def clear_default_flag(self, organization_id: uuid.UUID) -> None:
        """Unset is_default on all provider rows for this organization."""
        stmt = (
            update(LLMProviderConfig)
            .where(LLMProviderConfig.organization_id == organization_id)
            .values(is_default=False)
        )
        self.db.execute(stmt)
