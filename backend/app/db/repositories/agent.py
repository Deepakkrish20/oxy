"""Tenant-scoped repository for AI Agents and their assigned KnowledgeBases."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.models import Agent, AgentKnowledgeBase
from app.db.repositories.base import TenantScopedRepository


class AgentRepository(TenantScopedRepository[Agent]):
    """Data access layer for Agent records strictly scoped to organization_id."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=Agent)

    def get_with_kbs(self, organization_id: uuid.UUID, agent_id: uuid.UUID) -> Agent | None:
        """Fetch an organization-scoped Agent with preloaded knowledge_base_links."""
        stmt = (
            select(Agent)
            .options(selectinload(Agent.knowledge_base_links))
            .where(Agent.organization_id == organization_id, Agent.id == agent_id)
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def get_by_name(self, organization_id: uuid.UUID, name: str) -> Agent | None:
        """Look up an Agent by case-insensitive name within organization_id."""
        stmt = select(Agent).where(
            Agent.organization_id == organization_id,
            func.lower(Agent.name) == name.strip().lower(),
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def list_paginated(
        self,
        organization_id: uuid.UUID,
        include_inactive: bool = False,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Agent], int]:
        """Return paginated Agents within organization_id with preloaded knowledge bases."""
        filters = [Agent.organization_id == organization_id]
        if not include_inactive:
            filters.append(Agent.is_active.is_(True))

        total = int(
            self.db.execute(select(func.count()).select_from(Agent).where(*filters)).scalar_one()
        )
        items = list(
            self.db.execute(
                select(Agent)
                .options(selectinload(Agent.knowledge_base_links))
                .where(*filters)
                .order_by(Agent.display_priority.asc(), Agent.created_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    @staticmethod
    def set_knowledge_bases(agent: Agent, knowledge_base_ids: list[uuid.UUID]) -> None:
        """Replace an Agent's assigned knowledge base links deterministically without duplicates."""
        seen: set[uuid.UUID] = set()
        unique_ids: list[uuid.UUID] = []
        for kb_id in knowledge_base_ids:
            if kb_id not in seen:
                seen.add(kb_id)
                unique_ids.append(kb_id)

        agent.knowledge_base_links.clear()
        for kb_id in unique_ids:
            agent.knowledge_base_links.append(
                AgentKnowledgeBase(agent_id=agent.id, knowledge_base_id=kb_id)
            )
