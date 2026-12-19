"""Business service for creating, updating, and resolving tenant-scoped AI Agents."""

from uuid import UUID

from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import ConflictException, ForbiddenException, NotFoundException
from app.db.models import ActionIntegration, Agent, DocumentSet, Skill
from app.db.repositories.agent import AgentRepository
from app.schemas.agent import (
    AgentCreateRequest,
    AgentPrioritiesUpdateRequest,
    AgentResponse,
    AgentToolDescriptor,
    AgentUpdateRequest,
)
from app.schemas.common import PaginatedResponse, PaginationParams
from app.services.agents.tools import AgentToolRegistry, build_default_agent_tool_registry
from app.services.rag.vector_store import verify_kb_scope


class AgentService:
    """Manages tenant-isolated AI agents and validates assigned KnowledgeBase & tool access."""

    def __init__(self, db: Session, tool_registry: AgentToolRegistry | None = None) -> None:
        self._db = db
        self._repo = AgentRepository(db)
        self._tools = tool_registry or build_default_agent_tool_registry()

    def list_available_tools(self) -> list[AgentToolDescriptor]:
        """Return authorized built-in tools that can be assigned to agents."""
        return [
            AgentToolDescriptor(
                name=t.name,
                display_name=t.display_name,
                description=t.description,
                parameters_schema=t.parameters_schema,
            )
            for t in self._tools.list_tools()
        ]

    @staticmethod
    def _parse_uuids(raw_values: list[str] | None) -> list[UUID]:
        parsed: list[UUID] = []
        for val in raw_values or []:
            try:
                parsed.append(UUID(str(val)))
            except ValueError:
                continue
        return parsed

    @staticmethod
    def _to_response(agent: Agent) -> AgentResponse:
        return AgentResponse(
            id=agent.id,
            organization_id=agent.organization_id,
            name=agent.name,
            description=agent.description,
            system_prompt=agent.system_prompt,
            knowledge_base_ids=agent.knowledge_base_ids,
            enabled_tools=list(agent.enabled_tools or []),
            starter_prompts=list(getattr(agent, "starter_prompts_json", None) or []),
            document_set_ids=AgentService._parse_uuids(
                getattr(agent, "document_set_ids_json", None)
            ),
            skill_ids=list(getattr(agent, "skill_ids_json", None) or []),
            integration_ids=AgentService._parse_uuids(
                getattr(agent, "integration_ids_json", None)
            ),
            is_featured=bool(getattr(agent, "is_featured", False)),
            is_public=bool(getattr(agent, "is_public", True)),
            display_priority=int(getattr(agent, "display_priority", 100) or 100),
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
        validated_tools = self._tools.validate_tool_names(payload.enabled_tools)
        valid_ds_ids = self._validate_document_sets(
            tenant.organization_id, payload.document_set_ids
        )
        valid_int_ids = self._validate_integrations(
            tenant.organization_id, payload.integration_ids
        )
        valid_skill_ids = self._validate_skills(tenant.organization_id, payload.skill_ids)

        agent = Agent(
            organization_id=tenant.organization_id,
            name=clean_name,
            description=payload.description.strip() if payload.description else None,
            system_prompt=payload.system_prompt.strip(),
            model_provider=payload.model_provider.strip() if payload.model_provider else None,
            model_name=payload.model_name.strip() if payload.model_name else None,
            allow_general_fallback=payload.allow_general_fallback,
            is_active=payload.is_active,
            is_featured=payload.is_featured,
            is_public=payload.is_public,
            display_priority=payload.display_priority,
            enabled_tools=validated_tools,
            starter_prompts_json=[s.strip() for s in payload.starter_prompts if s.strip()][:8],
            document_set_ids_json=[str(x) for x in valid_ds_ids],
            skill_ids_json=valid_skill_ids,
            integration_ids_json=[str(x) for x in valid_int_ids],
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
        if payload.enabled_tools is not None:
            agent.enabled_tools = self._tools.validate_tool_names(payload.enabled_tools)
        if payload.starter_prompts is not None:
            agent.starter_prompts_json = [
                s.strip() for s in payload.starter_prompts if s.strip()
            ][:8]
        if payload.document_set_ids is not None:
            valid_ds = self._validate_document_sets(
                tenant.organization_id, payload.document_set_ids
            )
            agent.document_set_ids_json = [str(x) for x in valid_ds]
        if payload.integration_ids is not None:
            valid_ints = self._validate_integrations(
                tenant.organization_id, payload.integration_ids
            )
            agent.integration_ids_json = [str(x) for x in valid_ints]
        if payload.skill_ids is not None:
            agent.skill_ids_json = self._validate_skills(tenant.organization_id, payload.skill_ids)
        if payload.is_featured is not None:
            agent.is_featured = payload.is_featured
        if payload.is_public is not None:
            agent.is_public = payload.is_public
        if payload.display_priority is not None:
            agent.display_priority = payload.display_priority
        if payload.knowledge_base_ids is not None:
            validated_kbs = self._validate_kb_ids(tenant, payload.knowledge_base_ids)
            self._repo.set_knowledge_bases(agent, validated_kbs)

        self._db.commit()
        loaded = self._repo.get_with_kbs(tenant.organization_id, agent.id)
        return self._to_response(loaded or agent)

    def _validate_document_sets(
        self, organization_id: UUID, ds_ids: list[UUID]
    ) -> list[UUID]:
        if not ds_ids:
            return []
        from sqlalchemy import select

        found = set(
            self._db.execute(
                select(DocumentSet.id).where(
                    DocumentSet.organization_id == organization_id,
                    DocumentSet.id.in_(list(dict.fromkeys(ds_ids))),
                )
            )
            .scalars()
            .all()
        )
        return [x for x in dict.fromkeys(ds_ids) if x in found]

    def _validate_integrations(
        self, organization_id: UUID, int_ids: list[UUID]
    ) -> list[UUID]:
        if not int_ids:
            return []
        from sqlalchemy import select

        found = set(
            self._db.execute(
                select(ActionIntegration.id).where(
                    ActionIntegration.organization_id == organization_id,
                    ActionIntegration.id.in_(list(dict.fromkeys(int_ids))),
                )
            )
            .scalars()
            .all()
        )
        return [x for x in dict.fromkeys(int_ids) if x in found]

    def _validate_skills(self, organization_id: UUID, skill_ids: list[str]) -> list[str]:
        if not skill_ids:
            return []
        from sqlalchemy import select

        uuids = self._parse_uuids([s for s in skill_ids if not str(s).startswith("builtin:")])
        found_uuids = (
            set(
                self._db.execute(
                    select(Skill.id).where(
                        Skill.organization_id == organization_id,
                        Skill.id.in_(uuids),
                    )
                )
                .scalars()
                .all()
            )
            if uuids
            else set()
        )
        cleaned: list[str] = []
        for s in dict.fromkeys(skill_ids):
            if str(s).startswith("builtin:"):
                cleaned.append(str(s))
            else:
                try:
                    if UUID(str(s)) in found_uuids:
                        cleaned.append(str(s))
                except ValueError:
                    continue
        return cleaned

    def update_priorities(
        self, tenant: TenantContext, payload: AgentPrioritiesUpdateRequest
    ) -> dict[str, int]:
        """Batch-update display_priority order across agents in this organization."""
        if not payload.priorities:
            return {}
        from sqlalchemy import select

        agents = (
            self._db.execute(
                select(Agent).where(
                    Agent.organization_id == tenant.organization_id,
                    Agent.id.in_(list(payload.priorities.keys())),
                )
            )
            .scalars()
            .all()
        )
        updated: dict[str, int] = {}
        for ag in agents:
            new_prio = int(payload.priorities[ag.id])
            ag.display_priority = max(0, min(10000, new_prio))
            updated[str(ag.id)] = ag.display_priority
        self._db.commit()
        return updated

    def delete_agent(self, tenant: TenantContext, agent_id: UUID) -> None:
        """Delete an organization-scoped AI agent."""
        agent = self._repo.get_with_kbs(tenant.organization_id, agent_id)
        if agent is None:
            raise NotFoundException("Agent not found.")
        self._db.delete(agent)
        self._db.commit()
