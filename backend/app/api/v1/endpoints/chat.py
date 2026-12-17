"""Chat and conversation API endpoints (Owned by Member 1)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.api.dependencies import (
    TenantContext,
    get_chat_service,
    get_current_tenant_context,
    get_pagination_params,
)
from app.schemas.chat import ChatMessageResponse, ChatQueryRequest, ConversationSummary
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.services.chat import ChatService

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
    description="Return paginated conversations owned by the authenticated user.",
)
def list_conversations(
    include_archived: bool = Query(default=False),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[PaginatedResponse[ConversationSummary]]:
    """List tenant- and user-scoped conversations."""
    page = chat_service.list_conversations(
        tenant=tenant,
        pagination=pagination,
        include_archived=include_archived,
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
