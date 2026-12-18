"""Business service for creating, updating, and resolving tenant-scoped AI Agents."""

from uuid import UUID

from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import ConflictException, ForbiddenException, NotFoundException
from app.db.models import Agent
from app.db.repositories.agent import AgentRepository
from app.schemas.agent import AgentCreateRequest, AgentResponse, AgentUpdateRequest
from app.schemas.common import PaginatedResponse, PaginationParams
from app.services.rag.vector_store import verify_kb_scope


class AgentService:
    """Manages tenant-isolated AI agents and validates assigned KnowledgeBase access."""

    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = AgentRepository(db)

    @staticmethod
    def _to_response(agent: Agent) -> AgentResponse:
        return AgentResponse(
            id=agent.id,
            organization_id=agent.organization_id,
            name=agent.name,
            description=agent.description,
            system_prompt=agent.system_prompt,
            knowledge_base_ids=agent.knowledge_base_ids,
            model_provider=agent.model_provider,
            model_name=agent.model_name,
            allow_general_fallback=agent.allow_general_fallback,
            is_active=agent.is_active,
            created_by_user_id=agent.created_by_user_id,
            created_at=agent.created_at,
            updated_at=agent.updated_at,
        )

    def _validate_kb_ids(self, tenant: TenantContext, knowledge_base_ids: list[UUID]) -> list[UUID]:
        if not knowledge_base_ids:
            return []

        unique_ids = list(dict.fromkeys(knowledge_base_ids))
        valid_org_ids = set(verify_kb_scope(self._db, tenant.organization_id, unique_ids))
        if len(valid_org_ids) != len(unique_ids):
            raise NotFoundException(
                "One or more knowledge bases were not found within organization scope."
            )

        if tenant.allowed_knowledge_base_ids is not None:
            allowed_set = set(tenant.allowed_knowledge_base_ids)
            if not set(unique_ids).issubset(allowed_set):
                raise ForbiddenException(
                    "You do not have permission to assign one or more selected knowledge bases."
                )

        return unique_ids

    def create_agent(self, tenant: TenantContext, payload: AgentCreateRequest) -> AgentResponse:
        """Create a new AI agent scoped to the caller's organization."""
        clean_name = payload.name.strip()
        if self._repo.get_by_name(tenant.organization_id, clean_name) is not None:
            raise ConflictException(f"Agent '{clean_name}' already exists in this organization.")

        validated_kb_ids = self._validate_kb_ids(tenant, payload.knowledge_base_ids)

        agent = Agent(
            organization_id=tenant.organization_id,
            name=clean_name,
            description=payload.description.strip() if payload.description else None,
            system_prompt=payload.system_prompt.strip(),
            model_provider=payload.model_provider.strip() if payload.model_provider else None,
            model_name=payload.model_name.strip() if payload.model_name else None,
            allow_general_fallback=payload.allow_general_fallback,
            is_active=payload.is_active,
            created_by_user_id=tenant.user_id,
        )
        self._repo.create(agent)
        if validated_kb_ids:
            self._repo.set_knowledge_bases(agent, validated_kb_ids)
        self._db.commit()
        loaded = self._repo.get_with_kbs(tenant.organization_id, agent.id)
        return self._to_response(loaded or agent)

    def list_agents(
        self,
        tenant: TenantContext,
        pagination: PaginationParams,
        include_inactive: bool = False,
    ) -> PaginatedResponse[AgentResponse]:
        """List paginated AI agents belonging to the caller's organization."""
        rows, total = self._repo.list_paginated(
            organization_id=tenant.organization_id,
            include_inactive=include_inactive,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[self._to_response(row) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def get_agent(self, tenant: TenantContext, agent_id: UUID) -> AgentResponse:
        """Fetch one organization-scoped AI agent."""
        agent = self._repo.get_with_kbs(tenant.organization_id, agent_id)
        if agent is None:
            raise NotFoundException("Agent not found.")
        return self._to_response(agent)

    def get_active_agent_entity(self, tenant: TenantContext, agent_id: UUID) -> Agent:
        """Load an active Agent ORM instance for chat execution and verify KB permissions."""
        agent = self._repo.get_with_kbs(tenant.organization_id, agent_id)
        if agent is None:
            raise NotFoundException("Agent not found.")
        if not agent.is_active:
            raise ForbiddenException("Selected agent is currently inactive.")
        return agent

    def update_agent(
        self, tenant: TenantContext, agent_id: UUID, payload: AgentUpdateRequest
    ) -> AgentResponse:
        """Update an existing organization-scoped AI agent and its knowledge base bindings."""
        agent = self._repo.get_with_kbs(tenant.organization_id, agent_id)
        if agent is None:
            raise NotFoundException("Agent not found.")

        if payload.name is not None:
            clean_name = payload.name.strip()
            existing = self._repo.get_by_name(tenant.organization_id, clean_name)
            if existing is not None and existing.id != agent.id:
                raise ConflictException(
                    f"Agent '{clean_name}' already exists in this organization."
                )
            agent.name = clean_name

        if payload.description is not None:
            agent.description = payload.description.strip() or None
        if payload.system_prompt is not None:
            agent.system_prompt = payload.system_prompt.strip()
        if payload.model_provider is not None:
            agent.model_provider = payload.model_provider.strip() or None
        if payload.model_name is not None:
            agent.model_name = payload.model_name.strip() or None
        if payload.allow_general_fallback is not None:
            agent.allow_general_fallback = payload.allow_general_fallback
        if payload.is_active is not None:
            agent.is_active = payload.is_active
        if payload.knowledge_base_ids is not None:
            validated_kbs = self._validate_kb_ids(tenant, payload.knowledge_base_ids)
            self._repo.set_knowledge_bases(agent, validated_kbs)

        self._db.commit()
        loaded = self._repo.get_with_kbs(tenant.organization_id, agent.id)
        return self._to_response(loaded or agent)

    def delete_agent(self, tenant: TenantContext, agent_id: UUID) -> None:
        """Delete an organization-scoped AI agent."""
        agent = self._repo.get_with_kbs(tenant.organization_id, agent_id)
        if agent is None:
            raise NotFoundException("Agent not found.")
        self._db.delete(agent)
        self._db.commit()
