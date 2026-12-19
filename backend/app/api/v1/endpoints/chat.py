"""Chat and conversation API endpoints (Owned by Member 1)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.dependencies import (
    TenantContext,
    get_chat_service,
    get_current_tenant_context,
    get_db_session,
    get_pagination_params,
)
from app.schemas.chat import (
    ChatMessageResponse,
    ChatQueryRequest,
    ChatRegenerateRequest,
    ConversationCompactResponse,
    ConversationSummary,
    ConversationUpdateRequest,
    MessageEditRequest,
    MessageFeedbackRequest,
    SkillCatalogItem,
)
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.services.chat import ChatService
from app.services.skills.service import SkillService

router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post(
    "/completions",
    response_model=ApiResponse[ChatMessageResponse],
    summary="Submit a chat message",
    description=(
        "Execute a permission-aware RAG + LLM chat turn. Returns JSON ApiResponse when "
        "`stream=false` or Server-Sent Events (`text/event-stream`) when `stream=true`."
    ),
)
async def create_chat_completion(
    payload: ChatQueryRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ChatMessageResponse] | StreamingResponse:
    """Handle non-streaming JSON or SSE-streaming chat completion."""
    if payload.stream:
        return StreamingResponse(
            chat_service.stream_message(tenant, payload),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    reply = await chat_service.send_message(tenant, payload)
    return ApiResponse(success=True, data=reply)


@router.get(
    "/conversations",
    response_model=ApiResponse[PaginatedResponse[ConversationSummary]],
    summary="List conversations",
    description="Return paginated conversations owned by the authenticated user (pinned first).",
)
def list_conversations(
    include_archived: bool = Query(default=False),
    q: str | None = Query(default=None, max_length=120),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[PaginatedResponse[ConversationSummary]]:
    """List tenant- and user-scoped conversations."""
    page = chat_service.list_conversations(
        tenant=tenant,
        pagination=pagination,
        include_archived=include_archived,
        search_query=q,
    )
    return ApiResponse(success=True, data=page)


@router.get(
    "/conversations/{conversation_id}",
    response_model=ApiResponse[ConversationSummary],
    summary="Get conversation details",
    description="Return metadata for a single conversation owned by the authenticated user.",
)
def get_conversation(
    conversation_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ConversationSummary]:
    """Fetch one owned conversation."""
    summary = chat_service.get_conversation(tenant=tenant, conversation_id=conversation_id)
    return ApiResponse(success=True, data=summary)


@router.patch(
    "/conversations/{conversation_id}",
    response_model=ApiResponse[ConversationSummary],
    summary="Update conversation metadata",
    description="Rename, pin/unpin, or archive/unarchive an owned conversation.",
)
def update_conversation(
    conversation_id: UUID,
    payload: ConversationUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ConversationSummary]:
    """Update title, pinned, or archived flags for an owned conversation."""
    updated = chat_service.update_conversation(
        tenant=tenant, conversation_id=conversation_id, payload=payload
    )
    return ApiResponse(success=True, data=updated)


@router.delete(
    "/conversations/{conversation_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete a conversation",
    description="Delete an owned conversation and cascade-remove its message history.",
)
def delete_conversation(
    conversation_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[dict[str, str]]:
    """Delete an owned conversation."""
    chat_service.delete_conversation(tenant=tenant, conversation_id=conversation_id)
    return ApiResponse(
        success=True,
        data={"id": str(conversation_id), "status": "deleted"},
    )


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=ApiResponse[PaginatedResponse[ChatMessageResponse]],
    summary="List conversation messages",
    description="Return paginated ordered messages and citations for an owned conversation.",
)
def list_conversation_messages(
    conversation_id: UUID,
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[PaginatedResponse[ChatMessageResponse]]:
    """List paginated messages in chronological order."""
    page = chat_service.list_messages(
        tenant=tenant,
        conversation_id=conversation_id,
        pagination=pagination,
    )
    return ApiResponse(success=True, data=page)


@router.post(
    "/conversations/{conversation_id}/regenerate",
    response_model=ApiResponse[ChatMessageResponse],
    summary="Regenerate latest assistant reply",
    description="Regenerate the latest assistant turn cleanly without duplicating the user prompt.",
)
async def regenerate_last_response(
    conversation_id: UUID,
    payload: ChatRegenerateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ChatMessageResponse] | StreamingResponse:
    """Regenerate the latest assistant answer (supports both JSON and SSE streaming)."""
    if payload.stream:
        return StreamingResponse(
            chat_service.stream_regenerate_last_response(tenant, conversation_id, payload),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    reply = await chat_service.regenerate_last_response(tenant, conversation_id, payload)
    return ApiResponse(success=True, data=reply)


@router.post(
    "/messages/{message_id}/feedback",
    response_model=ApiResponse[ChatMessageResponse],
    summary="Submit feedback on an assistant message",
    description=(
        "Store thumbs-up / thumbs-down feedback and optional comment on an assistant reply."
    ),
)
def submit_message_feedback(
    message_id: UUID,
    payload: MessageFeedbackRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ChatMessageResponse]:
    """Record or clear thumbs up/down feedback on an assistant reply."""
    updated = chat_service.submit_message_feedback(
        tenant=tenant, message_id=message_id, payload=payload
    )
    return ApiResponse(success=True, data=updated)


@router.get(
    "/skills",
    response_model=ApiResponse[list[SkillCatalogItem]],
    summary="List composer slash skills",
    description="Return built-in and workspace slash commands (/summarize, etc.) for composer.",
)
def list_composer_skills(
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[list[SkillCatalogItem]]:
    """Return available custom + built-in slash skills."""
    skills = SkillService(db).list_skills(tenant=tenant, include_builtin=True, enabled_only=True)
    items = [
        SkillCatalogItem(
            slug=s.slug,
            name=s.name,
            description=s.description,
            prompt_prefix=s.instructions_markdown,
            category=s.category,
        )
        for s in skills
    ]
    return ApiResponse(success=True, data=items)


@router.post(
    "/conversations/{conversation_id}/messages/{message_id}/edit",
    response_model=ApiResponse[ChatMessageResponse],
    summary="Edit a user message into a new branch",
    description="Create an edited user branch and generate or stream a fresh assistant reply.",
)
async def edit_conversation_message(
    conversation_id: UUID,
    message_id: UUID,
    payload: MessageEditRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ChatMessageResponse] | StreamingResponse:
    """Edit an owned user message and create a sibling conversation branch."""
    if payload.stream:
        return StreamingResponse(
            chat_service.stream_edit_message(tenant, conversation_id, message_id, payload),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    reply = await chat_service.edit_message(tenant, conversation_id, message_id, payload)
    return ApiResponse(success=True, data=reply)


@router.post(
    "/conversations/{conversation_id}/branches/{message_id}/activate",
    response_model=ApiResponse[list[ChatMessageResponse]],
    summary="Switch active conversation branch",
    description="Activate the selected message version and return the active timeline.",
)
def activate_conversation_branch(
    conversation_id: UUID,
    message_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[list[ChatMessageResponse]]:
    """Switch active branch (< 1/N >) and return active chronological messages."""
    active_messages = chat_service.activate_branch(
        tenant=tenant, conversation_id=conversation_id, message_id=message_id
    )
    return ApiResponse(success=True, data=active_messages)


@router.post(
    "/conversations/{conversation_id}/compact",
    response_model=ApiResponse[ConversationCompactResponse],
    summary="Compact conversation context",
    description="Summarize earlier messages into a compact system checkpoint to save tokens.",
)
async def compact_conversation_context(
    conversation_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ConversationCompactResponse]:
    """Compact older conversation turns into a concise checkpoint."""
    result = await chat_service.compact_conversation(
        tenant=tenant, conversation_id=conversation_id
    )
    return ApiResponse(success=True, data=result)
