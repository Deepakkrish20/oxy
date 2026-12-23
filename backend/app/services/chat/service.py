"""Chat service coordinating conversation ownership, history, RAG, and streaming."""

import json
import logging
import time
from collections import defaultdict
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.core.exceptions import (
    AppException,
    BadRequestException,
    ForbiddenException,
    NotFoundException,
)
from app.db.models import ActionIntegration, Conversation, Document, Message
from app.db.repositories.chat import ConversationRepository, MessageRepository
from app.schemas.chat import (
    ChatCitation,
    ChatMessageResponse,
    ChatQueryRequest,
    ChatRegenerateRequest,
    ConversationCompactResponse,
    ConversationSummary,
    ConversationUpdateRequest,
    MessageEditRequest,
    MessageFeedbackRequest,
)
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.rag import RetrievalQueryDTO
from app.services.agents.service import AgentService
from app.services.agents.tool_executor import AgentToolExecutor
from app.services.agents.tools import (
    AgentToolRegistry,
    DynamicIntegrationTool,
    ToolExecutionContext,
    build_default_agent_tool_registry,
)
from app.services.chat.skills import get_skill_definition
from app.services.llm.base import ChatMessage
from app.services.llm.config_service import LLMProviderConfigService
from app.services.llm.image_gen_service import ImageGenerationService
from app.services.projects.service import ProjectService
from app.services.rag.catalog import WorkspaceCatalogService
from app.services.rag.history import ConversationHistoryBuilder
from app.services.rag.orchestrator import RAGOrchestrator, RetrievalService
from app.services.rag.permissions import RetrievalPermissions
from app.services.rag.search import DocumentSearchService
from app.services.rag.source_metadata import derive_source_type
from app.services.rag.web_search_service import WebSearchService
from app.services.research.deep_research_orchestrator import DeepResearchOrchestrator
from app.services.skills.service import SkillService
from app.services.workspace.usage_service import UsageAnalyticsService

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class _ResolvedExecution:
    agent_id: UUID | None
    custom_system_prompt: str | None
    provider: str | None
    model: str | None
    allow_general_fallback: bool
    query: RetrievalQueryDTO
    permissions: RetrievalPermissions
    temperature: float = 0.2
    enabled_tools: list[str] = field(default_factory=list)
    project_id: UUID | None = None
    reasoning_effort: str | None = None
    skill_slug: str | None = None
    attachments_count: int = 0
    deep_research: bool = False
    internal_search_enabled: bool = True
    web_search_enabled: bool = False
    code_interpreter_enabled: bool = False
    image_generation_enabled: bool = False
    integration_ids: list[UUID] = field(default_factory=list)


def _format_sse(event: str, payload: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, default=str)}\n\n"


class ChatService:
    """Business service managing multi-tenant chat conversations and grounded replies."""

    def __init__(
        self,
        db: Session,
        rag_orchestrator: RAGOrchestrator,
        settings: Settings | None = None,
        history_builder: ConversationHistoryBuilder | None = None,
    ) -> None:
        self._db = db
        self._rag = rag_orchestrator
        self._settings = settings or get_settings()
        self._conversations = ConversationRepository(db)
        self._messages = MessageRepository(db)
        self._history_builder = history_builder or ConversationHistoryBuilder(
            max_messages=self._settings.RAG_HISTORY_MESSAGES
        )

    def _compose_system_prompt(
        self,
        base_prompt: str | None,
        payload: ChatQueryRequest,
        org_id: UUID | None = None,
    ) -> str | None:
        parts: list[str] = []
        if base_prompt:
            parts.append(base_prompt)
        if payload.reasoning_effort == "low":
            parts.append("Reasoning Preference: Be concise and direct.")
        elif payload.reasoning_effort == "medium":
            parts.append("Reasoning Preference: Use balanced structured reasoning.")
        elif payload.reasoning_effort == "high":
            parts.append(
                "Reasoning Preference: Perform thorough step-by-step verification and cite details."
            )
        if payload.skill_slug:
            custom_skill_prompt = (
                SkillService(self._db).resolve_prompt_for_slug(org_id, payload.skill_slug)
                if org_id is not None
                else None
            )
            if custom_skill_prompt is not None:
                parts.append(custom_skill_prompt)
            else:
                skill = get_skill_definition(payload.skill_slug)
                if skill is not None:
                    parts.append(skill.prompt_prefix)
        for item in (payload.attachments or [])[:4]:
            title = str(item.get("title") or "Pasted Context").strip()[:120]
            content = str(item.get("content") or "").strip()[:4000]
            if content:
                parts.append(f"[Attached Context: {title}]\n{content}")
        return "\n\n".join(parts) if parts else None

    @staticmethod
    def _build_run_steps(
        *,
        execution: _ResolvedExecution,
        grounded: bool,
        citations_count: int,
        provider_name: str,
        model_name: str,
        duration_ms: int,
        tool_traces: list[dict[str, object]] | None = None,
    ) -> list[dict[str, object]]:
        steps: list[dict[str, object]] = [
            {
                "id": "context",
                "label": "Prepared workspace & prompt context",
                "status": "completed",
                "detail": (
                    f"Skill: /{execution.skill_slug}"
                    if execution.skill_slug
                    else (
                        f"{execution.attachments_count} paste attachment(s)"
                        if execution.attachments_count > 0
                        else "Standard tenant & project scope"
                    )
                ),
            }
        ]
        if tool_traces:
            for idx, trace in enumerate(tool_traces):
                steps.append(
                    {
                        "id": f"tool-{idx}",
                        "label": f"Ran tool: {trace.get('tool', 'action')}",
                        "status": "completed" if trace.get("success", True) else "error",
                        "detail": str(trace.get("summary") or "Completed"),
                    }
                )
        else:
            steps.append(
                {
                    "id": "retrieval",
                    "label": "Searched enterprise knowledge",
                    "status": "completed",
                    "detail": (
                        f"Matched {citations_count} grounded source(s)"
                        if grounded
                        else "Direct reasoning fallback"
                    ),
                }
            )
        steps.append(
            {
                "id": "generation",
                "label": f"Generated response ({model_name or provider_name})",
                "status": "completed",
                "detail": f"Provider: {provider_name}"
                + (
                    f" • Reasoning: {execution.reasoning_effort}"
                    if execution.reasoning_effort
                    else ""
                ),
                "duration_ms": duration_ms,
            }
        )
        return steps

    @staticmethod
    def _derive_title(prompt: str) -> str:
        first_line = prompt.strip().splitlines()[0].strip() if prompt.strip() else ""
        if not first_line:
            return "New Conversation"
        return f"{first_line[:77]}..." if len(first_line) > 80 else first_line

    @staticmethod
    def _to_conversation_summary(conv: Conversation) -> ConversationSummary:
        return ConversationSummary(
            id=conv.id,
            agent_id=conv.agent_id,
            project_id=conv.project_id,
            title=conv.title,
            model_provider=conv.model_provider,
            model_name=conv.model_name,
            is_pinned=conv.is_pinned,
            is_archived=conv.is_archived,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
        )

    @staticmethod
    def _build_sibling_map(all_messages: list[Message]) -> dict[UUID, tuple[int, int, list[UUID]]]:
        groups: dict[tuple[UUID | None, str, int], list[Message]] = defaultdict(list)
        for row in all_messages:
            groups[(row.parent_message_id, row.role, row.sequence_number)].append(row)
        sibling_map: dict[UUID, tuple[int, int, list[UUID]]] = {}
        for group_rows in groups.values():
            ordered = sorted(group_rows, key=lambda r: (r.version_number, r.sequence_number))
            ids = [r.id for r in ordered]
            total = len(ids)
            for idx, r in enumerate(ordered, start=1):
                sibling_map[r.id] = (idx, total, ids)
        return sibling_map

    @staticmethod
    def _derive_source_type(doc: Document) -> tuple[str, str | None]:
        return derive_source_type(
            content_type=doc.content_type,
            title=doc.title,
            external_source_id=doc.external_source_id,
        )

    def _load_citation_doc_map(
        self, organization_id: UUID, doc_ids: list[UUID]
    ) -> dict[str, Document]:
        if not doc_ids:
            return {}
        docs = list(
            self._db.execute(
                select(Document).where(
                    Document.organization_id == organization_id,
                    Document.id.in_(list(dict.fromkeys(doc_ids))),
                )
            )
            .scalars()
            .all()
        )
        return {str(d.id): d for d in docs}

    def _enrich_serialized_citations(
        self, organization_id: UUID, raw_citations: list[dict[str, object]]
    ) -> list[dict[str, object]]:
        if not raw_citations:
            return []
        doc_ids: list[UUID] = []
        for item in raw_citations:
            raw_id = item.get("document_id")
            if not raw_id:
                continue
            try:
                doc_ids.append(raw_id if isinstance(raw_id, UUID) else UUID(str(raw_id)))
            except ValueError:
                continue
        doc_map = self._load_citation_doc_map(organization_id, doc_ids)
        enriched: list[dict[str, object]] = []
        for item in raw_citations:
            copy_item = dict(item)
            doc = doc_map.get(str(copy_item.get("document_id")))
            if doc is not None:
                source_type, source_url = self._derive_source_type(doc)
                copy_item["document_title"] = copy_item.get("document_title") or doc.title
                copy_item["content_type"] = copy_item.get("content_type") or doc.content_type
                if not copy_item.get("source_type") or copy_item.get("source_type") == "file":
                    copy_item["source_type"] = source_type
                copy_item["source_url"] = copy_item.get("source_url") or source_url
                copy_item["updated_at"] = copy_item.get("updated_at") or (
                    doc.updated_at.isoformat() if doc.updated_at else None
                )
            enriched.append(copy_item)
        return enriched

    def _collect_doc_map_for_messages(
        self, organization_id: UUID, rows: list[Message]
    ) -> dict[str, Document]:
        doc_ids: list[UUID] = []
        for row in rows:
            for item in row.sources_json or []:
                raw_id = item.get("document_id")
                if not raw_id:
                    continue
                try:
                    doc_ids.append(raw_id if isinstance(raw_id, UUID) else UUID(str(raw_id)))
                except ValueError:
                    continue
        return self._load_citation_doc_map(organization_id, doc_ids)

    @staticmethod
    def _to_message_response(
        msg: Message,
        sibling_map: dict[UUID, tuple[int, int, list[UUID]]] | None = None,
        doc_map: dict[str, Document] | None = None,
    ) -> ChatMessageResponse:
        raw_sources = msg.sources_json or []
        citations: list[ChatCitation] = []
        for item in raw_sources:
            cit = ChatCitation.model_validate(item)
            if doc_map is not None:
                doc = doc_map.get(str(cit.document_id))
                if doc is not None:
                    source_type, source_url = ChatService._derive_source_type(doc)
                    cit = cit.model_copy(
                        update={
                            "document_title": cit.document_title or doc.title,
                            "content_type": cit.content_type or doc.content_type,
                            "source_type": (
                                source_type if cit.source_type == "file" else cit.source_type
                            ),
                            "source_url": cit.source_url or source_url,
                            "updated_at": cit.updated_at or doc.updated_at,
                        }
                    )
            citations.append(cit)
        meta = dict(msg.metadata_json or {})
        v_idx, v_count, sibling_ids = (
            sibling_map.get(msg.id, (1, 1, [msg.id])) if sibling_map else (1, 1, [msg.id])
        )
        return ChatMessageResponse(
            id=msg.id,
            conversation_id=msg.conversation_id,
            parent_message_id=msg.parent_message_id,
            role=msg.role,  # type: ignore[arg-type]
            content=msg.content,
            sequence_number=msg.sequence_number,
            version_index=v_idx,
            version_count=v_count,
            sibling_ids=sibling_ids,
            citations=citations,
            grounded=bool(meta.get("grounded", False)),
            feedback=msg.feedback,  # type: ignore[arg-type]
            feedback_comment=msg.feedback_comment,
            metadata=meta,
            created_at=msg.created_at,
        )

    def _get_owned_conversation(self, tenant: TenantContext, conversation_id: UUID) -> Conversation:
        conv = self._conversations.get_by_id(tenant.organization_id, conversation_id)
        if conv is None:
            raise NotFoundException("Conversation not found.")
        if conv.user_id != tenant.user_id:
            raise ForbiddenException("You do not have permission to access this conversation.")
        return conv

    def _get_or_create_conversation(
        self,
        tenant: TenantContext,
        payload: ChatQueryRequest,
        resolved_agent_id: UUID | None = None,
        resolved_project_id: UUID | None = None,
    ) -> Conversation:
        if payload.conversation_id is not None:
            conv = self._get_owned_conversation(tenant, payload.conversation_id)
            if payload.agent_id is not None:
                conv.agent_id = payload.agent_id
            if payload.project_id is not None and conv.project_id != payload.project_id:
                conv.project_id = payload.project_id
            if payload.provider:
                conv.model_provider = payload.provider
            if payload.model:
                conv.model_name = payload.model
            conv.updated_at = datetime.now(UTC)
            return conv

        conv = Conversation(
            organization_id=tenant.organization_id,
            user_id=tenant.user_id,
            agent_id=resolved_agent_id,
            project_id=resolved_project_id,
            title=self._derive_title(payload.message),
            model_provider=payload.provider,
            model_name=payload.model,
        )
        return self._conversations.create(conv)

    def _resolve_execution(
        self,
        tenant: TenantContext,
        payload: ChatQueryRequest,
        existing_conv: Conversation | None = None,
    ) -> _ResolvedExecution:
        target_project_id = (
            payload.project_id
            if payload.project_id is not None
            else (existing_conv.project_id if existing_conv is not None else None)
        )
        project_prompt: str | None = None
        project_kb_ids: list[UUID] = []
        if target_project_id is not None:
            project_prompt, project_kb_ids = ProjectService(self._db).build_project_context(
                tenant, target_project_id
            )

        target_agent_id = (
            payload.agent_id
            if payload.agent_id is not None
            else (existing_conv.agent_id if existing_conv is not None else None)
        )
        _, integration_tool_names = self._resolve_integration_tools(
            tenant.organization_id, payload.integration_ids
        )
        base_tools: list[str] = []
        if payload.code_interpreter_enabled:
            base_tools.extend(["python_sandbox", "calculator"])
        for tname in integration_tool_names:
            if tname not in base_tools:
                base_tools.append(tname)

        if target_agent_id is None:
            requested_kbs = (
                list(dict.fromkeys([*payload.knowledge_base_ids, *project_kb_ids]))
                if payload.internal_search_enabled
                else []
            )
            query = RetrievalQueryDTO(
                organization_id=tenant.organization_id,
                knowledge_base_ids=requested_kbs,
                query=payload.message,
                min_score=self._settings.RAG_MIN_SIMILARITY_SCORE,
            )
            permissions = RetrievalPermissions(
                organization_id=tenant.organization_id,
                allowed_knowledge_base_ids=(
                    tenant.allowed_knowledge_base_ids
                    if payload.internal_search_enabled
                    else []
                ),
            )
            return _ResolvedExecution(
                agent_id=None,
                custom_system_prompt=self._compose_system_prompt(
                    project_prompt, payload, org_id=tenant.organization_id
                ),
                provider=payload.provider,
                model=payload.model,
                allow_general_fallback=payload.allow_general_fallback,
                query=query,
                permissions=permissions,
                temperature=payload.temperature,
                enabled_tools=base_tools,
                project_id=target_project_id,
                reasoning_effort=payload.reasoning_effort,
                skill_slug=payload.skill_slug,
                attachments_count=len(payload.attachments or []),
                deep_research=payload.deep_research,
                internal_search_enabled=payload.internal_search_enabled,
                web_search_enabled=payload.web_search_enabled,
                code_interpreter_enabled=payload.code_interpreter_enabled,
                image_generation_enabled=payload.image_generation_enabled,
                integration_ids=list(payload.integration_ids),
            )

        agent = AgentService(self._db).get_active_agent_entity(tenant, target_agent_id)
        agent_kb_ids = list(agent.knowledge_base_ids)
        raw_ds_ids = list(getattr(agent, "document_set_ids_json", None) or [])
        if raw_ds_ids:
            parsed_ds_ids: list[UUID] = []
            for ds_val in raw_ds_ids:
                try:
                    parsed_ds_ids.append(UUID(str(ds_val)))
                except ValueError:
                    continue
            if parsed_ds_ids:
                resolved_ds_kbs = DocumentSearchService(
                    db=self._db,
                    retrieval_service=self._rag._retrieval_service,  # type: ignore[arg-type]
                    settings=self._settings,
                )._resolve_document_set_kb_ids(tenant.organization_id, parsed_ds_ids)
                agent_kb_ids = list(dict.fromkeys([*agent_kb_ids, *resolved_ds_kbs]))

        if agent_kb_ids:
            if tenant.allowed_knowledge_base_ids is not None:
                allowed_set = set(tenant.allowed_knowledge_base_ids)
                effective_allowed_kbs: list[UUID] | None = [
                    kb_id for kb_id in agent_kb_ids if kb_id in allowed_set
                ]
            else:
                effective_allowed_kbs = list(agent_kb_ids)
        else:
            effective_allowed_kbs = tenant.allowed_knowledge_base_ids

        prompt_sections: list[str] = []
        if agent.system_prompt:
            prompt_sections.append(agent.system_prompt)
        bound_skills = list(getattr(agent, "skill_ids_json", None) or [])
        if bound_skills:
            prompt_sections.extend(
                SkillService(self._db).resolve_prompts_by_ids(tenant.organization_id, bound_skills)
            )
        if project_prompt:
            prompt_sections.append(project_prompt)
        combined_prompt = "\n\n".join(prompt_sections) if prompt_sections else None
        requested_kbs = payload.knowledge_base_ids or agent_kb_ids
        if project_kb_ids and not requested_kbs:
            requested_kbs = project_kb_ids
        elif project_kb_ids:
            requested_kbs = list(dict.fromkeys([*requested_kbs, *project_kb_ids]))
        agent_tools = list(agent.enabled_tools or [])
        for extra in base_tools:
            if extra not in agent_tools:
                agent_tools.append(extra)
        effective_kbs_out = effective_allowed_kbs if payload.internal_search_enabled else []
        return _ResolvedExecution(
            agent_id=agent.id,
            custom_system_prompt=self._compose_system_prompt(
                combined_prompt, payload, org_id=tenant.organization_id
            ),
            provider=payload.provider or agent.model_provider,
            model=payload.model or agent.model_name,
            allow_general_fallback=payload.allow_general_fallback or agent.allow_general_fallback,
            query=RetrievalQueryDTO(
                organization_id=tenant.organization_id,
                knowledge_base_ids=requested_kbs if payload.internal_search_enabled else [],
                query=payload.message,
                min_score=self._settings.RAG_MIN_SIMILARITY_SCORE,
            ),
            permissions=RetrievalPermissions(
                organization_id=tenant.organization_id,
                allowed_knowledge_base_ids=effective_kbs_out,
            ),
            temperature=payload.temperature,
            enabled_tools=agent_tools,
            project_id=target_project_id,
            reasoning_effort=payload.reasoning_effort,
            skill_slug=payload.skill_slug,
            attachments_count=len(payload.attachments or []),
            deep_research=payload.deep_research,
            internal_search_enabled=payload.internal_search_enabled,
            web_search_enabled=payload.web_search_enabled,
            code_interpreter_enabled=payload.code_interpreter_enabled,
            image_generation_enabled=payload.image_generation_enabled,
            integration_ids=list(payload.integration_ids),
        )

    def _bind_tenant_gateway(self, organization_id: UUID) -> None:
        config_service = LLMProviderConfigService(db=self._db, settings=self._settings)
        self._rag._llm_gateway = config_service.build_gateway_for_organization(
            organization_id,
            base_gateway=self._rag.llm_gateway,
        )

    def _load_recent_history(
        self, tenant: TenantContext, conversation_id: UUID | None
    ) -> list[ChatMessage]:
        if conversation_id is None:
            return []
        recent_rows = self._messages.list_recent_by_conversation(
            organization_id=tenant.organization_id,
            conversation_id=conversation_id,
            limit=self._settings.RAG_HISTORY_MESSAGES,
        )
        return self._history_builder.build(recent_rows)

    def list_conversations(
        self,
        tenant: TenantContext,
        pagination: PaginationParams,
        include_archived: bool = False,
        search_query: str | None = None,
    ) -> PaginatedResponse[ConversationSummary]:
        rows, total = self._conversations.list_by_user(
            organization_id=tenant.organization_id,
            user_id=tenant.user_id,
            include_archived=include_archived,
            search_query=search_query,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[self._to_conversation_summary(row) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def get_conversation(self, tenant: TenantContext, conversation_id: UUID) -> ConversationSummary:
        conv = self._get_owned_conversation(tenant, conversation_id)
        return self._to_conversation_summary(conv)

    def update_conversation(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        payload: ConversationUpdateRequest,
    ) -> ConversationSummary:
        """Rename, pin/unpin, or archive/unarchive an owned conversation."""
        conv = self._get_owned_conversation(tenant, conversation_id)
        if payload.title is not None:
            conv.title = payload.title.strip() or conv.title
        if payload.is_pinned is not None:
            conv.is_pinned = payload.is_pinned
        if payload.is_archived is not None:
            conv.is_archived = payload.is_archived
        conv.updated_at = datetime.now(UTC)
        self._db.commit()
        self._db.refresh(conv)
        return self._to_conversation_summary(conv)

    def submit_message_feedback(
        self,
        tenant: TenantContext,
        message_id: UUID,
        payload: MessageFeedbackRequest,
    ) -> ChatMessageResponse:
        """Persist thumbs up/down feedback and optional comment on an assistant turn."""
        msg = self._messages.get_by_id(tenant.organization_id, message_id)
        if msg is None:
            raise NotFoundException("Message not found.")
        self._get_owned_conversation(tenant, msg.conversation_id)
        if msg.role != "assistant":
            raise BadRequestException("Feedback can only be submitted on assistant messages.")
        msg.feedback = payload.feedback
        msg.feedback_comment = (
            payload.feedback_comment.strip() if payload.feedback_comment else None
        )
        self._db.commit()
        self._db.refresh(msg)
        return self._to_message_response(msg)

    def _prepare_regeneration(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        payload: ChatRegenerateRequest,
    ) -> tuple[Conversation, ChatQueryRequest, list[ChatMessage], UUID]:
        conv = self._get_owned_conversation(tenant, conversation_id)
        recent = self._messages.list_recent_by_conversation(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            limit=max(20, self._settings.RAG_HISTORY_MESSAGES + 4),
        )
        user_turns = [m for m in recent if m.role == "user"]
        if not user_turns:
            raise BadRequestException("No user message found to regenerate.")
        last_user = user_turns[-1]
        self._messages.deactivate_from_sequence(
            tenant.organization_id, conv.id, last_user.sequence_number + 1
        )
        prior_rows = [m for m in recent if m.sequence_number < last_user.sequence_number]
        history = self._history_builder.build(prior_rows)
        synth_payload = ChatQueryRequest(
            conversation_id=conv.id,
            agent_id=payload.agent_id if payload.agent_id is not None else conv.agent_id,
            knowledge_base_ids=payload.knowledge_base_ids,
            message=last_user.content,
            provider=payload.provider or conv.model_provider,
            model=payload.model or conv.model_name,
            temperature=payload.temperature,
            reasoning_effort=payload.reasoning_effort,
            stream=payload.stream,
            allow_general_fallback=payload.allow_general_fallback,
        )
        return conv, synth_payload, history, last_user.id

    async def regenerate_last_response(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        payload: ChatRegenerateRequest,
    ) -> ChatMessageResponse:
        """Preserve the previous reply as a branch version and regenerate a fresh answer."""
        try:
            conv, synth_payload, history, parent_user_id = self._prepare_regeneration(
                tenant, conversation_id, payload
            )
            execution = self._resolve_execution(tenant, synth_payload, conv)
            next_seq = self._messages.get_next_sequence_number(tenant.organization_id, conv.id)
            return await self._generate_and_persist_turn(
                tenant=tenant,
                conv=conv,
                execution=execution,
                user_text=synth_payload.message,
                history=history,
                sequence_number=next_seq,
                parent_message_id=parent_user_id,
            )
        except Exception:
            self._db.rollback()
            raise

    async def stream_regenerate_last_response(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        payload: ChatRegenerateRequest,
    ) -> AsyncIterator[str]:
        """SSE-stream regeneration as a new version branch without duplicating user turn."""
        conv, synth_payload, history, parent_user_id = self._prepare_regeneration(
            tenant, conversation_id, payload
        )
        execution = self._resolve_execution(tenant, synth_payload, conv)
        next_seq = self._messages.get_next_sequence_number(tenant.organization_id, conv.id)
        async for event_chunk in self._stream_and_persist_turn(
            tenant=tenant,
            conv=conv,
            execution=execution,
            user_text=synth_payload.message,
            history=history,
            sequence_number=next_seq,
            parent_message_id=parent_user_id,
        ):
            yield event_chunk

    def _prepare_edit(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        message_id: UUID,
        payload: MessageEditRequest,
    ) -> tuple[Conversation, ChatQueryRequest, list[ChatMessage], UUID, int]:
        conv = self._get_owned_conversation(tenant, conversation_id)
        all_msgs = self._messages.list_all_by_conversation(tenant.organization_id, conv.id)
        target_msg = next((m for m in all_msgs if m.id == message_id), None)
        if target_msg is None:
            raise NotFoundException("Target message not found.")
        if target_msg.role != "user":
            raise BadRequestException("Only user messages can be edited into a new branch.")

        parent_id = target_msg.parent_message_id
        if parent_id is None and target_msg.sequence_number > 1:
            prev_row = next(
                (
                    m
                    for m in reversed(all_msgs)
                    if m.is_active and m.sequence_number < target_msg.sequence_number
                ),
                None,
            )
            if prev_row is not None:
                parent_id = prev_row.id
                target_msg.parent_message_id = parent_id

        edit_seq = target_msg.sequence_number
        prior_rows = [m for m in all_msgs if m.is_active and m.sequence_number < edit_seq]
        history = self._history_builder.build(prior_rows[-self._settings.RAG_HISTORY_MESSAGES :])
        self._messages.deactivate_from_sequence(tenant.organization_id, conv.id, edit_seq)
        next_version = self._messages.get_next_version_number(
            tenant.organization_id, conv.id, parent_id, "user"
        )
        edited_user = self._messages.add_message(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            role="user",
            content=payload.content.strip(),
            sequence_number=edit_seq,
            parent_message_id=parent_id,
            is_active=True,
            version_number=next_version,
        )
        self._db.flush()
        synth_payload = ChatQueryRequest(
            conversation_id=conv.id,
            agent_id=payload.agent_id if payload.agent_id is not None else conv.agent_id,
            knowledge_base_ids=payload.knowledge_base_ids,
            message=edited_user.content,
            provider=payload.provider or conv.model_provider,
            model=payload.model or conv.model_name,
            temperature=payload.temperature,
            reasoning_effort=payload.reasoning_effort,
            skill_slug=payload.skill_slug,
            stream=payload.stream,
            allow_general_fallback=payload.allow_general_fallback,
        )
        return conv, synth_payload, history, edited_user.id, edit_seq + 1

    async def edit_message(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        message_id: UUID,
        payload: MessageEditRequest,
    ) -> ChatMessageResponse:
        """Create an edited user branch and generate a fresh assistant response."""
        try:
            conv, synth_payload, history, new_user_id, next_seq = self._prepare_edit(
                tenant, conversation_id, message_id, payload
            )
            execution = self._resolve_execution(tenant, synth_payload, conv)
            return await self._generate_and_persist_turn(
                tenant=tenant,
                conv=conv,
                execution=execution,
                user_text=synth_payload.message,
                history=history,
                sequence_number=next_seq,
                parent_message_id=new_user_id,
            )
        except Exception:
            self._db.rollback()
            raise

    async def stream_edit_message(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        message_id: UUID,
        payload: MessageEditRequest,
    ) -> AsyncIterator[str]:
        """SSE-stream an edited user prompt branch."""
        conv, synth_payload, history, new_user_id, next_seq = self._prepare_edit(
            tenant, conversation_id, message_id, payload
        )
        execution = self._resolve_execution(tenant, synth_payload, conv)
        async for event_chunk in self._stream_and_persist_turn(
            tenant=tenant,
            conv=conv,
            execution=execution,
            user_text=synth_payload.message,
            history=history,
            sequence_number=next_seq,
            parent_message_id=new_user_id,
        ):
            yield event_chunk

    def activate_branch(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        message_id: UUID,
    ) -> list[ChatMessageResponse]:
        """Switch the active linear conversation path to include message_id and its latest chain."""
        self._get_owned_conversation(tenant, conversation_id)
        all_msgs = self._messages.list_all_by_conversation(tenant.organization_id, conversation_id)
        target = next((m for m in all_msgs if m.id == message_id), None)
        if target is None:
            raise NotFoundException("Branch message not found.")

        self._messages.deactivate_from_sequence(
            tenant.organization_id, conversation_id, target.sequence_number
        )
        children_by_parent: dict[UUID, list[Message]] = defaultdict(list)
        for row in all_msgs:
            if row.parent_message_id is not None:
                children_by_parent[row.parent_message_id].append(row)

        current: Message | None = target
        while current is not None:
            current.is_active = True
            kids = children_by_parent.get(current.id, [])
            if not kids:
                current = None
                continue
            current = sorted(kids, key=lambda r: (r.version_number, r.sequence_number))[-1]

        self._db.commit()
        refreshed = self._messages.list_all_by_conversation(
            tenant.organization_id, conversation_id
        )
        sibling_map = self._build_sibling_map(refreshed)
        active = [m for m in refreshed if m.is_active]
        active.sort(key=lambda m: m.sequence_number)
        doc_map = self._collect_doc_map_for_messages(tenant.organization_id, active)
        return [self._to_message_response(m, sibling_map, doc_map) for m in active]

    async def compact_conversation(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
    ) -> ConversationCompactResponse:
        """Summarize older conversation turns into a compact system checkpoint."""
        conv = self._get_owned_conversation(tenant, conversation_id)
        active_rows, _ = self._messages.list_by_conversation(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            limit=200,
            offset=0,
            active_only=True,
        )
        if len(active_rows) <= 2:
            return ConversationCompactResponse(
                conversation_id=conv.id,
                compacted_messages=0,
                summary="Conversation already fits cleanly inside active context.",
                saved_tokens_estimate=0,
            )

        older_rows = active_rows[:-2]
        tail_rows = active_rows[-2:]
        transcript_lines = [f"{r.role.upper()}: {r.content[:500]}" for r in older_rows]
        joined = "\n".join(transcript_lines)
        summary_text = ""
        try:
            self._bind_tenant_gateway(tenant.organization_id)
            provider = self._rag.llm_gateway.get_provider(conv.model_provider)
            res = await provider.generate_chat_completion(
                messages=[
                    ChatMessage(
                        role="system",
                        content=(
                            "Summarize the earlier chat history into 3-5 concise bullet points "
                            "preserving key facts, user preferences, and decisions."
                        ),
                    ),
                    ChatMessage(role="user", content=joined[:8000]),
                ],
                model=conv.model_name,
                temperature=0.1,
                max_tokens=300,
            )
            summary_text = res.content.strip()
        except Exception:
            summary_text = ""

        if not summary_text:
            bullets = [f"- {r.role.capitalize()}: {r.content.strip()[:140]}" for r in older_rows]
            summary_text = "Compacted conversation context:\n" + "\n".join(bullets[:6])

        saved_tokens = max(0, (len(joined) - len(summary_text)) // 4)
        for row in older_rows:
            row.is_active = False
        self._db.flush()

        min_seq = older_rows[0].sequence_number
        first_tail = tail_rows[0]
        compact_msg = self._messages.add_message(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            role="system",
            content=summary_text,
            sequence_number=min_seq,
            metadata={"is_compaction": True, "compacted_count": len(older_rows)},
            is_active=True,
        )
        self._db.flush()
        first_tail.parent_message_id = compact_msg.id
        conv.updated_at = datetime.now(UTC)
        self._db.commit()

        return ConversationCompactResponse(
            conversation_id=conv.id,
            compacted_messages=len(older_rows),
            summary=summary_text,
            saved_tokens_estimate=saved_tokens,
        )

    def delete_conversation(self, tenant: TenantContext, conversation_id: UUID) -> None:
        self._get_owned_conversation(tenant, conversation_id)
        self._conversations.delete_by_id(tenant.organization_id, conversation_id)
        self._db.commit()

    def list_messages(
        self,
        tenant: TenantContext,
        conversation_id: UUID,
        pagination: PaginationParams,
    ) -> PaginatedResponse[ChatMessageResponse]:
        self._get_owned_conversation(tenant, conversation_id)
        all_msgs = self._messages.list_all_by_conversation(tenant.organization_id, conversation_id)
        sibling_map = self._build_sibling_map(all_msgs)
        rows, total = self._messages.list_by_conversation(
            organization_id=tenant.organization_id,
            conversation_id=conversation_id,
            limit=pagination.limit,
            offset=pagination.offset,
            active_only=True,
        )
        doc_map = self._collect_doc_map_for_messages(tenant.organization_id, rows)
        return PaginatedResponse(
            items=[self._to_message_response(row, sibling_map, doc_map) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def _resolve_integration_tools(
        self, organization_id: UUID, integration_ids: list[UUID]
    ) -> tuple[AgentToolRegistry, list[str]]:
        registry = build_default_agent_tool_registry()
        extra_names: list[str] = []
        if not integration_ids:
            return registry, extra_names
        rows = (
            self._db.execute(
                select(ActionIntegration).where(
                    ActionIntegration.organization_id == organization_id,
                    ActionIntegration.id.in_(integration_ids),
                    ActionIntegration.is_enabled.is_(True),
                )
            )
            .scalars()
            .all()
        )
        for row in rows:
            tool = DynamicIntegrationTool(row)
            registry.register(tool)
            extra_names.append(tool.name)
        return registry, extra_names

    async def _prepare_combined_web_context(
        self,
        *,
        tenant: TenantContext,
        execution: _ResolvedExecution,
        user_text: str,
    ) -> tuple[str, list[ChatCitation], bool]:
        context_parts: list[str] = []
        citations: list[ChatCitation] = []
        if execution.internal_search_enabled:
            baseline = await self._rag.prepare_context(execution.query, execution.permissions)
            if baseline.context_text:
                context_parts.append(baseline.context_text)
            citations.extend(baseline.citations)
        if execution.web_search_enabled:
            web_svc = WebSearchService(self._db)
            hits = await web_svc.search(
                organization_id=tenant.organization_id,
                query=user_text,
            )
            if hits:
                web_ctx, web_cits = web_svc.to_context_and_citations(
                    organization_id=tenant.organization_id,
                    hits=hits,
                )
                context_parts.append(web_ctx)
                citations.extend(web_cits)
        combined_text = "\n\n".join(context_parts)
        return combined_text, citations, bool(citations)

    async def _run_agent_with_tools(
        self,
        tenant: TenantContext,
        execution: _ResolvedExecution,
        message_text: str,
        history: list[ChatMessage],
    ):
        retrieval_svc = (
            self._rag.retrieval_service
            if isinstance(self._rag.retrieval_service, RetrievalService)
            else None
        )
        ctx = ToolExecutionContext(
            db=self._db,
            tenant=tenant,
            allowed_knowledge_base_ids=execution.permissions.allowed_knowledge_base_ids,
            retrieval_service=retrieval_svc,
        )
        combined_ctx, combined_cits, _ = await self._prepare_combined_web_context(
            tenant=tenant,
            execution=execution,
            user_text=message_text,
        )
        registry, _ = self._resolve_integration_tools(
            tenant.organization_id, execution.integration_ids
        )
        executor = AgentToolExecutor(llm_gateway=self._rag.llm_gateway, tool_registry=registry)
        return await executor.execute(
            user_message=message_text,
            custom_system_prompt=execution.custom_system_prompt
            or "You are a specialized enterprise AI assistant.",
            enabled_tools=execution.enabled_tools,
            ctx=ctx,
            history=history,
            baseline_context=combined_ctx,
            baseline_citations=combined_cits,
            provider_name=execution.provider,
            model=execution.model,
        )

    async def _generate_and_persist_turn(
        self,
        *,
        tenant: TenantContext,
        conv: Conversation,
        execution: _ResolvedExecution,
        user_text: str,
        history: list[ChatMessage],
        sequence_number: int,
        parent_message_id: UUID | None = None,
    ) -> ChatMessageResponse:
        started = time.perf_counter()
        self._bind_tenant_gateway(tenant.organization_id)
        use_tools = bool(execution.enabled_tools) and (
            self._rag.classify_intent(user_text) != "conversational"
        )
        tool_traces: list[dict[str, object]] | None = None
        if execution.image_generation_enabled:
            img_res = await ImageGenerationService(self._db).generate(
                organization_id=tenant.organization_id,
                prompt=user_text,
            )
            serialized_citations = []
            grounded_flag = False
            provider_used = img_res.provider
            model_used = img_res.model
            assistant_metadata = {
                "grounded": False,
                "provider": provider_used,
                "model": model_used,
                "image_url": img_res.image_url,
            }
            reply_content = img_res.markdown_content
        elif execution.deep_research:
            research_steps: list[dict[str, object]] = []

            async def _collect_step(evt: dict[str, object]) -> None:
                idx = next(
                    (
                        i
                        for i, existing in enumerate(research_steps)
                        if existing.get("id") == evt.get("id")
                    ),
                    -1,
                )
                if idx >= 0:
                    research_steps[idx] = evt
                else:
                    research_steps.append(evt)

            orchestrator = DeepResearchOrchestrator(
                retrieval_service=self._rag._retrieval_service,
                llm_gateway=self._rag.llm_gateway,
            )
            report = await orchestrator.execute(
                query=user_text,
                organization_id=tenant.organization_id,
                knowledge_base_ids=execution.query.knowledge_base_ids,
                permissions=execution.permissions,
                min_score=execution.query.min_score,
                provider=execution.provider,
                model=execution.model,
                allow_general_fallback=execution.allow_general_fallback,
                custom_system_prompt=execution.custom_system_prompt,
                history=history,
                temperature=execution.temperature,
                on_step=_collect_step,
            )
            serialized_citations = [c.model_dump(mode="json") for c in report.citations]
            grounded_flag = report.grounded
            provider_used = report.provider
            model_used = report.model
            assistant_metadata = {
                "grounded": grounded_flag,
                "provider": provider_used,
                "model": model_used,
                "deep_research": True,
                "research_plan": report.plan_markdown,
                "subagents": [s.model_dump(mode="json") for s in report.subagents],
                "research_steps": research_steps,
            }
            reply_content = report.report_markdown
        elif use_tools:
            tool_result = await self._run_agent_with_tools(tenant, execution, user_text, history)
            serialized_citations = [c.model_dump(mode="json") for c in tool_result.citations]
            tool_traces = [
                {
                    "tool": t.tool,
                    "arguments": t.arguments,
                    "success": t.success,
                    "summary": t.summary,
                }
                for t in tool_result.tool_calls
            ]
            grounded_flag = tool_result.grounded
            provider_used = tool_result.provider
            model_used = tool_result.model
            assistant_metadata: dict[str, object] = {
                "grounded": grounded_flag,
                "provider": provider_used,
                "model": model_used,
                "usage": tool_result.usage,
                "tool_calls": tool_traces,
            }
            reply_content = tool_result.content
        elif self._rag.classify_intent(execution.query.query) == "workspace_inventory":
            inventory = WorkspaceCatalogService(self._db).build_inventory(
                organization_id=tenant.organization_id,
                permissions=execution.permissions,
                requested_kb_ids=execution.query.knowledge_base_ids,
            )
            rag_result = await self._rag.answer_inventory_query(
                query_text=execution.query.query,
                inventory=inventory,
                provider_name=execution.provider,
                model=execution.model,
                custom_system_prompt=execution.custom_system_prompt,
                history=history,
                temperature=execution.temperature,
            )
            serialized_citations = [c.model_dump(mode="json") for c in rag_result.citations]
            grounded_flag = rag_result.grounded
            provider_used = rag_result.answer.provider
            model_used = rag_result.answer.model
            assistant_metadata = {
                "grounded": grounded_flag,
                "provider": provider_used,
                "model": model_used,
                "usage": rag_result.answer.usage,
            }
            reply_content = rag_result.answer.content
        elif execution.web_search_enabled:
            web_ctx, web_cits, web_grounded = await self._prepare_combined_web_context(
                tenant=tenant,
                execution=execution,
                user_text=user_text,
            )
            msgs = self._rag._build_messages(
                user_text,
                web_ctx,
                custom_system_prompt=execution.custom_system_prompt,
                history=history,
            )
            llm_resp = await self._rag.llm_gateway.complete(
                messages=msgs,
                provider_name=execution.provider,
                model=execution.model,
                temperature=execution.temperature,
            )
            serialized_citations = [c.model_dump(mode="json") for c in web_cits]
            grounded_flag = web_grounded
            provider_used = llm_resp.provider
            model_used = llm_resp.model
            assistant_metadata = {
                "grounded": grounded_flag,
                "provider": provider_used,
                "model": model_used,
                "usage": llm_resp.usage,
                "web_search": True,
            }
            reply_content = llm_resp.content
        else:
            rag_result = await self._rag.answer_query(
                query=execution.query,
                permissions=execution.permissions,
                provider_name=execution.provider,
                model=execution.model,
                allow_ungrounded_fallback=execution.allow_general_fallback,
                custom_system_prompt=execution.custom_system_prompt,
                history=history,
                temperature=execution.temperature,
            )
            serialized_citations = [c.model_dump(mode="json") for c in rag_result.citations]
            grounded_flag = rag_result.grounded
            provider_used = rag_result.answer.provider
            model_used = rag_result.answer.model
            assistant_metadata = {
                "grounded": grounded_flag,
                "provider": provider_used,
                "model": model_used,
                "usage": rag_result.answer.usage,
            }
            reply_content = rag_result.answer.content

        serialized_citations = self._enrich_serialized_citations(
            tenant.organization_id, serialized_citations
        )
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        assistant_metadata["run_steps"] = self._build_run_steps(
            execution=execution,
            grounded=grounded_flag,
            citations_count=len(serialized_citations),
            provider_name=provider_used,
            model_name=model_used,
            duration_ms=elapsed_ms,
            tool_traces=tool_traces,
        )
        if execution.agent_id is not None:
            assistant_metadata["agent_id"] = str(execution.agent_id)
        if assistant_metadata.get("research_steps"):
            assistant_metadata["run_steps"] = [
                *assistant_metadata["research_steps"],  # type: ignore[misc]
                *assistant_metadata["run_steps"],  # type: ignore[misc]
            ]
            assistant_metadata.pop("research_steps", None)

        version_num = self._messages.get_next_version_number(
            tenant.organization_id, conv.id, parent_message_id, "assistant"
        )
        assistant_msg = self._messages.add_message(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            role="assistant",
            content=reply_content,
            sequence_number=sequence_number,
            citations=serialized_citations,
            metadata=assistant_metadata,
            parent_message_id=parent_message_id,
            is_active=True,
            version_number=version_num,
        )
        conv.updated_at = datetime.now(UTC)
        self._db.commit()
        all_msgs = self._messages.list_all_by_conversation(tenant.organization_id, conv.id)
        sibling_map = self._build_sibling_map(all_msgs)
        return self._to_message_response(assistant_msg, sibling_map)

    async def _stream_and_persist_turn(
        self,
        *,
        tenant: TenantContext,
        conv: Conversation,
        execution: _ResolvedExecution,
        user_text: str,
        history: list[ChatMessage],
        sequence_number: int,
        parent_message_id: UUID | None = None,
    ) -> AsyncIterator[str]:
        started = time.perf_counter()
        try:
            self._bind_tenant_gateway(tenant.organization_id)
            yield _format_sse(
                "step",
                {
                    "id": "context",
                    "label": "Prepared workspace & prompt context",
                    "status": "completed",
                    "detail": (
                        f"Skill: /{execution.skill_slug}"
                        if execution.skill_slug
                        else "Tenant & project scope resolved"
                    ),
                },
            )
            use_tools = bool(execution.enabled_tools) and (
                self._rag.classify_intent(user_text) != "conversational"
            )
            tool_traces: list[dict[str, object]] | None = None
            research_steps_streamed: list[dict[str, object]] = []
            if execution.image_generation_enabled:
                yield _format_sse(
                    "step",
                    {
                        "id": "image_gen",
                        "label": "Generating image",
                        "status": "running",
                    },
                )
                img_res = await ImageGenerationService(self._db).generate(
                    organization_id=tenant.organization_id,
                    prompt=user_text,
                )
                serialized_citations = []
                grounded = False
                yield _format_sse(
                    "step",
                    {
                        "id": "image_gen",
                        "label": f"Generated image ({img_res.provider})",
                        "status": "completed",
                    },
                )
                yield _format_sse(
                    "metadata",
                    {
                        "conversation_id": str(conv.id),
                        "agent_id": str(execution.agent_id) if execution.agent_id else None,
                        "grounded": False,
                        "citations": [],
                    },
                )
                full_content = img_res.markdown_content
                yield _format_sse("token", {"token": full_content})
                provider_used = img_res.provider
                model_used = img_res.model
                assistant_metadata = {
                    "grounded": False,
                    "provider": provider_used,
                    "model": model_used,
                    "image_url": img_res.image_url,
                }
            elif execution.deep_research:
                step_queue: list[dict[str, object]] = []

                async def _capture_stream_step(evt: dict[str, object]) -> None:
                    step_queue.append(evt)
                    idx = next(
                        (
                            i
                            for i, existing in enumerate(research_steps_streamed)
                            if existing.get("id") == evt.get("id")
                        ),
                        -1,
                    )
                    if idx >= 0:
                        research_steps_streamed[idx] = evt
                    else:
                        research_steps_streamed.append(evt)

                orchestrator = DeepResearchOrchestrator(
                    retrieval_service=self._rag._retrieval,  # type: ignore[arg-type]
                    llm_gateway=self._rag.llm_gateway,
                )
                report = await orchestrator.execute(
                    query=user_text,
                    organization_id=tenant.organization_id,
                    knowledge_base_ids=execution.query.knowledge_base_ids,
                    permissions=execution.permissions,
                    min_score=execution.query.min_score,
                    provider=execution.provider,
                    model=execution.model,
                    allow_general_fallback=execution.allow_general_fallback,
                    custom_system_prompt=execution.custom_system_prompt,
                    history=history,
                    temperature=execution.temperature,
                    on_step=_capture_stream_step,
                )
                for step_evt in step_queue:
                    yield _format_sse("step", step_evt)

                serialized_citations = self._enrich_serialized_citations(
                    tenant.organization_id,
                    [c.model_dump(mode="json") for c in report.citations],
                )
                grounded = report.grounded
                yield _format_sse(
                    "metadata",
                    {
                        "conversation_id": str(conv.id),
                        "agent_id": str(execution.agent_id) if execution.agent_id else None,
                        "grounded": grounded,
                        "citations": serialized_citations,
                        "deep_research": True,
                        "research_plan": report.plan_markdown,
                    },
                )
                full_content = report.report_markdown
                yield _format_sse("token", {"token": full_content})
                provider_used = report.provider
                model_used = report.model
                assistant_metadata = {
                    "grounded": grounded,
                    "provider": provider_used,
                    "model": model_used,
                    "deep_research": True,
                    "research_plan": report.plan_markdown,
                    "subagents": [s.model_dump(mode="json") for s in report.subagents],
                }
            elif use_tools:
                yield _format_sse(
                    "step",
                    {"id": "tools", "label": "Running agent tools", "status": "running"},
                )
                tool_result = await self._run_agent_with_tools(
                    tenant, execution, user_text, history
                )
                serialized_citations = self._enrich_serialized_citations(
                    tenant.organization_id,
                    [c.model_dump(mode="json") for c in tool_result.citations],
                )
                grounded = tool_result.grounded
                tool_traces = [
                    {
                        "tool": t.tool,
                        "arguments": t.arguments,
                        "success": t.success,
                        "summary": t.summary,
                    }
                    for t in tool_result.tool_calls
                ]
                yield _format_sse(
                    "metadata",
                    {
                        "conversation_id": str(conv.id),
                        "agent_id": str(execution.agent_id) if execution.agent_id else None,
                        "grounded": grounded,
                        "citations": serialized_citations,
                        "tool_calls": tool_traces,
                    },
                )
                full_content = tool_result.content
                yield _format_sse("token", {"token": full_content})
                provider_used = tool_result.provider
                model_used = tool_result.model
                assistant_metadata: dict[str, object] = {
                    "grounded": grounded,
                    "provider": provider_used,
                    "model": model_used,
                    "tool_calls": tool_traces,
                }
            elif self._rag.classify_intent(execution.query.query) == "workspace_inventory":
                yield _format_sse(
                    "step",
                    {
                        "id": "retrieval",
                        "label": "Inspecting workspace document catalog",
                        "status": "running",
                    },
                )
                inventory = WorkspaceCatalogService(self._db).build_inventory(
                    organization_id=tenant.organization_id,
                    permissions=execution.permissions,
                    requested_kb_ids=execution.query.knowledge_base_ids,
                )
                citations, grounded, token_iter = await self._rag.stream_inventory_answer(
                    query_text=execution.query.query,
                    inventory=inventory,
                    provider_name=execution.provider,
                    model=execution.model,
                    custom_system_prompt=execution.custom_system_prompt,
                    history=history,
                    temperature=execution.temperature,
                )
                serialized_citations = self._enrich_serialized_citations(
                    tenant.organization_id,
                    [c.model_dump(mode="json") for c in citations],
                )
                yield _format_sse(
                    "step",
                    {
                        "id": "retrieval",
                        "label": "Inspected workspace document catalog",
                        "status": "completed",
                        "detail": (
                            f"Found {inventory.document_count} document(s) across "
                            f"{inventory.knowledge_base_count} knowledge base(s)"
                        ),
                    },
                )
                yield _format_sse(
                    "step",
                    {
                        "id": "generation",
                        "label": f"Synthesizing response ({execution.model or 'default'})",
                        "status": "running",
                    },
                )
                yield _format_sse(
                    "metadata",
                    {
                        "conversation_id": str(conv.id),
                        "agent_id": str(execution.agent_id) if execution.agent_id else None,
                        "grounded": grounded,
                        "citations": serialized_citations,
                    },
                )

                chunks = []
                async for token in token_iter:
                    chunks.append(token)
                    yield _format_sse("token", {"token": token})

                full_content = "".join(chunks)
                provider_used = execution.provider or "configured"
                model_used = execution.model or "default"
                assistant_metadata = {
                    "grounded": grounded,
                    "provider": provider_used,
                    "model": model_used,
                }
            elif execution.web_search_enabled:
                yield _format_sse(
                    "step",
                    {
                        "id": "retrieval",
                        "label": "Searching live web & workspace knowledge",
                        "status": "running",
                    },
                )
                web_ctx, web_cits, grounded = await self._prepare_combined_web_context(
                    tenant=tenant,
                    execution=execution,
                    user_text=user_text,
                )
                serialized_citations = self._enrich_serialized_citations(
                    tenant.organization_id,
                    [c.model_dump(mode="json") for c in web_cits],
                )
                yield _format_sse(
                    "step",
                    {
                        "id": "retrieval",
                        "label": "Searched live web & knowledge",
                        "status": "completed",
                        "detail": (
                            f"Matched {len(serialized_citations)} source(s)"
                            if grounded
                            else "Direct reasoning fallback"
                        ),
                    },
                )
                yield _format_sse(
                    "step",
                    {
                        "id": "generation",
                        "label": f"Synthesizing response ({execution.model or 'default'})",
                        "status": "running",
                    },
                )
                yield _format_sse(
                    "metadata",
                    {
                        "conversation_id": str(conv.id),
                        "agent_id": str(execution.agent_id) if execution.agent_id else None,
                        "grounded": grounded,
                        "citations": serialized_citations,
                    },
                )
                msgs = self._rag._build_messages(
                    user_text,
                    web_ctx,
                    custom_system_prompt=execution.custom_system_prompt,
                    history=history,
                )
                chunks = []
                async for token in self._rag.llm_gateway.stream(
                    messages=msgs,
                    provider_name=execution.provider,
                    model=execution.model,
                    temperature=execution.temperature,
                ):
                    chunks.append(token)
                    yield _format_sse("token", {"token": token})

                full_content = "".join(chunks)
                provider_used = execution.provider or "configured"
                model_used = execution.model or "default"
                assistant_metadata = {
                    "grounded": grounded,
                    "provider": provider_used,
                    "model": model_used,
                    "web_search": True,
                }
            else:
                yield _format_sse(
                    "step",
                    {
                        "id": "retrieval",
                        "label": "Searching enterprise knowledge",
                        "status": "running",
                    },
                )
                citations, grounded, token_iter = await self._rag.stream_answer(
                    query=execution.query,
                    permissions=execution.permissions,
                    provider_name=execution.provider,
                    model=execution.model,
                    allow_ungrounded_fallback=execution.allow_general_fallback,
                    custom_system_prompt=execution.custom_system_prompt,
                    history=history,
                    temperature=execution.temperature,
                )
                serialized_citations = self._enrich_serialized_citations(
                    tenant.organization_id,
                    [c.model_dump(mode="json") for c in citations],
                )
                yield _format_sse(
                    "step",
                    {
                        "id": "retrieval",
                        "label": "Searched enterprise knowledge",
                        "status": "completed",
                        "detail": (
                            f"Matched {len(serialized_citations)} source(s)"
                            if grounded
                            else "Direct reasoning fallback"
                        ),
                    },
                )
                yield _format_sse(
                    "step",
                    {
                        "id": "generation",
                        "label": f"Synthesizing response ({execution.model or 'default'})",
                        "status": "running",
                    },
                )
                yield _format_sse(
                    "metadata",
                    {
                        "conversation_id": str(conv.id),
                        "agent_id": str(execution.agent_id) if execution.agent_id else None,
                        "grounded": grounded,
                        "citations": serialized_citations,
                    },
                )

                chunks: list[str] = []
                async for token in token_iter:
                    chunks.append(token)
                    yield _format_sse("token", {"token": token})

                full_content = "".join(chunks)
                provider_used = execution.provider or ("none" if not grounded else "configured")
                model_used = execution.model or ("none" if not grounded else "default")
                assistant_metadata = {
                    "grounded": grounded,
                    "provider": provider_used,
                    "model": model_used,
                }

            serialized_citations = self._enrich_serialized_citations(
                tenant.organization_id, serialized_citations
            )
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            run_steps = self._build_run_steps(
                execution=execution,
                grounded=grounded,
                citations_count=len(serialized_citations),
                provider_name=provider_used,
                model_name=model_used,
                duration_ms=elapsed_ms,
                tool_traces=tool_traces,
            )
            if research_steps_streamed:
                run_steps = [*research_steps_streamed, *run_steps]
            assistant_metadata["run_steps"] = run_steps
            if execution.agent_id is not None:
                assistant_metadata["agent_id"] = str(execution.agent_id)

            version_num = self._messages.get_next_version_number(
                tenant.organization_id, conv.id, parent_message_id, "assistant"
            )
            assistant_msg = self._messages.add_message(
                organization_id=tenant.organization_id,
                conversation_id=conv.id,
                role="assistant",
                content=full_content,
                sequence_number=sequence_number,
                citations=serialized_citations,
                metadata=assistant_metadata,
                parent_message_id=parent_message_id,
                is_active=True,
                version_number=version_num,
            )
            conv.updated_at = datetime.now(UTC)
            self._db.commit()
            all_msgs = self._messages.list_all_by_conversation(tenant.organization_id, conv.id)
            sibling_map = self._build_sibling_map(all_msgs)
            yield _format_sse(
                "done",
                {
                    "message": self._to_message_response(assistant_msg, sibling_map).model_dump(
                        mode="json"
                    ),
                    "run_steps": run_steps,
                },
            )
        except AppException as exc:
            self._db.rollback()
            yield _format_sse("error", {"code": exc.code, "message": exc.message})
        except Exception:
            self._db.rollback()
            logger.exception("Unexpected error during chat streaming")
            yield _format_sse(
                "error",
                {
                    "code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected error occurred while streaming.",
                },
            )

    def _create_user_turn(
        self,
        *,
        tenant: TenantContext,
        conv: Conversation,
        existing_conv: Conversation | None,
        payload: ChatQueryRequest,
    ) -> tuple[list[ChatMessage], Message, int]:
        prior_rows = (
            self._messages.list_recent_by_conversation(
                organization_id=tenant.organization_id,
                conversation_id=conv.id,
                limit=self._settings.RAG_HISTORY_MESSAGES,
            )
            if existing_conv is not None
            else []
        )
        history = self._history_builder.build(prior_rows)
        parent_id = prior_rows[-1].id if prior_rows else None
        next_seq = self._messages.get_next_sequence_number(tenant.organization_id, conv.id)
        user_meta: dict[str, object] = {}
        if payload.skill_slug:
            user_meta["skill_slug"] = payload.skill_slug
        if payload.attachments:
            user_meta["attachments"] = [
                {
                    "title": str(a.get("title") or "Paste")[:120],
                    "char_count": len(str(a.get("content") or "")),
                }
                for a in payload.attachments[:4]
            ]
        user_msg = self._messages.add_message(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            role="user",
            content=payload.message,
            sequence_number=next_seq,
            metadata=user_meta,
            parent_message_id=parent_id,
            is_active=True,
            version_number=1,
        )
        self._db.flush()
        return history, user_msg, next_seq

    async def send_message(
        self,
        tenant: TenantContext,
        payload: ChatQueryRequest,
    ) -> ChatMessageResponse:
        """Persist user message, run permission-aware RAG/tool loop, and persist assistant reply."""
        try:
            UsageAnalyticsService(self._db).assert_within_budget(
                tenant.organization_id, tenant.user_id
            )
            existing_conv = (
                self._get_owned_conversation(tenant, payload.conversation_id)
                if payload.conversation_id is not None
                else None
            )
            execution = self._resolve_execution(tenant, payload, existing_conv)
            conv = self._get_or_create_conversation(
                tenant,
                payload,
                resolved_agent_id=execution.agent_id,
                resolved_project_id=execution.project_id,
            )
            history, user_msg, next_seq = self._create_user_turn(
                tenant=tenant, conv=conv, existing_conv=existing_conv, payload=payload
            )
            return await self._generate_and_persist_turn(
                tenant=tenant,
                conv=conv,
                execution=execution,
                user_text=payload.message,
                history=history,
                sequence_number=next_seq + 1,
                parent_message_id=user_msg.id,
            )
        except Exception:
            self._db.rollback()
            raise

    async def stream_message(
        self,
        tenant: TenantContext,
        payload: ChatQueryRequest,
    ) -> AsyncIterator[str]:
        """Yield SSE events (step -> metadata -> token* -> done | error) and persist turn."""
        UsageAnalyticsService(self._db).assert_within_budget(
            tenant.organization_id, tenant.user_id
        )
        existing_conv = (
            self._get_owned_conversation(tenant, payload.conversation_id)
            if payload.conversation_id is not None
            else None
        )
        execution = self._resolve_execution(tenant, payload, existing_conv)
        conv = self._get_or_create_conversation(
            tenant,
            payload,
            resolved_agent_id=execution.agent_id,
            resolved_project_id=execution.project_id,
        )
        history, user_msg, next_seq = self._create_user_turn(
            tenant=tenant, conv=conv, existing_conv=existing_conv, payload=payload
        )
        async for event_chunk in self._stream_and_persist_turn(
            tenant=tenant,
            conv=conv,
            execution=execution,
            user_text=payload.message,
            history=history,
            sequence_number=next_seq + 1,
            parent_message_id=user_msg.id,
        ):
            yield event_chunk
