"""Chat service coordinating conversation ownership, history, RAG, and streaming."""

import json
import logging
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.db.models import Conversation, Message
from app.db.repositories.chat import ConversationRepository, MessageRepository
from app.schemas.chat import (
    ChatCitation,
    ChatMessageResponse,
    ChatQueryRequest,
    ConversationSummary,
)
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.rag import RetrievalQueryDTO
from app.services.agents.service import AgentService
from app.services.llm.base import ChatMessage
from app.services.rag.history import ConversationHistoryBuilder
from app.services.rag.orchestrator import RAGOrchestrator
from app.services.rag.permissions import RetrievalPermissions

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
            title=conv.title,
            model_provider=conv.model_provider,
            model_name=conv.model_name,
            is_archived=conv.is_archived,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
        )

    @staticmethod
    def _to_message_response(msg: Message) -> ChatMessageResponse:
        raw_sources = msg.sources_json or []
        citations = [ChatCitation.model_validate(item) for item in raw_sources]
        meta = dict(msg.metadata_json or {})
        return ChatMessageResponse(
            id=msg.id,
            conversation_id=msg.conversation_id,
            role=msg.role,  # type: ignore[arg-type]
            content=msg.content,
            sequence_number=msg.sequence_number,
            citations=citations,
            grounded=bool(meta.get("grounded", False)),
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
    ) -> Conversation:
        if payload.conversation_id is not None:
            conv = self._get_owned_conversation(tenant, payload.conversation_id)
            if payload.agent_id is not None:
                conv.agent_id = payload.agent_id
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
        target_agent_id = (
            payload.agent_id
            if payload.agent_id is not None
            else (existing_conv.agent_id if existing_conv is not None else None)
        )
        if target_agent_id is None:
            query = RetrievalQueryDTO(
                organization_id=tenant.organization_id,
                knowledge_base_ids=payload.knowledge_base_ids,
                query=payload.message,
                min_score=self._settings.RAG_MIN_SIMILARITY_SCORE,
            )
            permissions = RetrievalPermissions(
                organization_id=tenant.organization_id,
                allowed_knowledge_base_ids=tenant.allowed_knowledge_base_ids,
            )
            return _ResolvedExecution(
                agent_id=None,
                custom_system_prompt=None,
                provider=payload.provider,
                model=payload.model,
                allow_general_fallback=payload.allow_general_fallback,
                query=query,
                permissions=permissions,
            )

        agent = AgentService(self._db).get_active_agent_entity(tenant, target_agent_id)
        agent_kb_ids = agent.knowledge_base_ids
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

        requested_kbs = payload.knowledge_base_ids or agent_kb_ids
        return _ResolvedExecution(
            agent_id=agent.id,
            custom_system_prompt=agent.system_prompt,
            provider=payload.provider or agent.model_provider,
            model=payload.model or agent.model_name,
            allow_general_fallback=payload.allow_general_fallback or agent.allow_general_fallback,
            query=RetrievalQueryDTO(
                organization_id=tenant.organization_id,
                knowledge_base_ids=requested_kbs,
                query=payload.message,
                min_score=self._settings.RAG_MIN_SIMILARITY_SCORE,
            ),
            permissions=RetrievalPermissions(
                organization_id=tenant.organization_id,
                allowed_knowledge_base_ids=effective_allowed_kbs,
            ),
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
    ) -> PaginatedResponse[ConversationSummary]:
        rows, total = self._conversations.list_by_user(
            organization_id=tenant.organization_id,
            user_id=tenant.user_id,
            include_archived=include_archived,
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
        rows, total = self._messages.list_by_conversation(
            organization_id=tenant.organization_id,
            conversation_id=conversation_id,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[self._to_message_response(row) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    async def send_message(
        self,
        tenant: TenantContext,
        payload: ChatQueryRequest,
    ) -> ChatMessageResponse:
        """Persist user message, run permission-aware RAG + LLM, and persist assistant reply."""
        try:
            existing_conv = (
                self._get_owned_conversation(tenant, payload.conversation_id)
                if payload.conversation_id is not None
                else None
            )
            execution = self._resolve_execution(tenant, payload, existing_conv)
            conv = self._get_or_create_conversation(
                tenant, payload, resolved_agent_id=execution.agent_id
            )
            history = self._load_recent_history(
                tenant, payload.conversation_id if existing_conv is not None else None
            )
            next_seq = self._messages.get_next_sequence_number(tenant.organization_id, conv.id)
            self._messages.add_message(
                organization_id=tenant.organization_id,
                conversation_id=conv.id,
                role="user",
                content=payload.message,
                sequence_number=next_seq,
            )

            rag_result = await self._rag.answer_query(
                query=execution.query,
                permissions=execution.permissions,
                provider_name=execution.provider,
                model=execution.model,
                allow_ungrounded_fallback=execution.allow_general_fallback,
                custom_system_prompt=execution.custom_system_prompt,
                history=history,
            )

            serialized_citations = [c.model_dump(mode="json") for c in rag_result.citations]
            assistant_metadata = {
                "grounded": rag_result.grounded,
                "provider": rag_result.answer.provider,
                "model": rag_result.answer.model,
                "usage": rag_result.answer.usage,
            }
            if execution.agent_id is not None:
                assistant_metadata["agent_id"] = str(execution.agent_id)

            assistant_msg = self._messages.add_message(
                organization_id=tenant.organization_id,
                conversation_id=conv.id,
                role="assistant",
                content=rag_result.answer.content,
                sequence_number=next_seq + 1,
                citations=serialized_citations,
                metadata=assistant_metadata,
            )
            conv.updated_at = datetime.now(UTC)
            self._db.commit()
            self._db.refresh(assistant_msg)
            return self._to_message_response(assistant_msg)
        except Exception:
            self._db.rollback()
            raise

    async def stream_message(
        self,
        tenant: TenantContext,
        payload: ChatQueryRequest,
    ) -> AsyncIterator[str]:
        """Yield SSE events (metadata -> token* -> done | error) and persist completed turn."""
        existing_conv = (
            self._get_owned_conversation(tenant, payload.conversation_id)
            if payload.conversation_id is not None
            else None
        )
        execution = self._resolve_execution(tenant, payload, existing_conv)
        conv = self._get_or_create_conversation(
            tenant, payload, resolved_agent_id=execution.agent_id
        )
        history = self._load_recent_history(
            tenant, payload.conversation_id if existing_conv is not None else None
        )
        next_seq = self._messages.get_next_sequence_number(tenant.organization_id, conv.id)
        self._messages.add_message(
            organization_id=tenant.organization_id,
            conversation_id=conv.id,
            role="user",
            content=payload.message,
            sequence_number=next_seq,
        )

        try:
            citations, grounded, token_iter = await self._rag.stream_answer(
                query=execution.query,
                permissions=execution.permissions,
                provider_name=execution.provider,
                model=execution.model,
                allow_ungrounded_fallback=execution.allow_general_fallback,
                custom_system_prompt=execution.custom_system_prompt,
                history=history,
            )
            serialized_citations = [c.model_dump(mode="json") for c in citations]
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
            assistant_metadata: dict[str, object] = {
                "grounded": grounded,
                "provider": execution.provider or ("none" if not grounded else "configured"),
                "model": execution.model or ("none" if not grounded else "default"),
            }
            if execution.agent_id is not None:
                assistant_metadata["agent_id"] = str(execution.agent_id)

            assistant_msg = self._messages.add_message(
                organization_id=tenant.organization_id,
                conversation_id=conv.id,
                role="assistant",
                content=full_content,
                sequence_number=next_seq + 1,
                citations=serialized_citations,
                metadata=assistant_metadata,
            )
            conv.updated_at = datetime.now(UTC)
            self._db.commit()
            self._db.refresh(assistant_msg)
            yield _format_sse(
                "done",
                {"message": self._to_message_response(assistant_msg).model_dump(mode="json")},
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
