"""AI Agents CRUD and agent-bound chat endpoints (Owned by Member 1)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.api.dependencies import (
    TenantContext,
    get_agent_service,
    get_chat_service,
    get_current_tenant_context,
    get_pagination_params,
)
from app.schemas.agent import (
    AgentChatRequest,
    AgentCreateRequest,
    AgentPrioritiesUpdateRequest,
    AgentResponse,
    AgentToolDescriptor,
    AgentUpdateRequest,
)
from app.schemas.chat import ChatMessageResponse, ChatQueryRequest
from app.schemas.common import ApiResponse, PaginatedResponse, PaginationParams
from app.services.agents import AgentService
from app.services.chat import ChatService

router = APIRouter(prefix="/agents", tags=["Agents"])


@router.get(
    "/tools",
    response_model=ApiResponse[list[AgentToolDescriptor]],
    summary="List authorized agent tools",
    description="Return built-in free enterprise tools assignable to AI agents.",
)
def list_agent_tools(
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[list[AgentToolDescriptor]]:
    """List built-in tools available for agent orchestration."""
    return ApiResponse(success=True, data=agent_service.list_available_tools())


@router.post(
    "",
    response_model=ApiResponse[AgentResponse],
    summary="Create an AI agent",
    description="Create a specialized AI assistant with a custom system prompt and assigned KBs.",
)
def create_agent(
    payload: AgentCreateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[AgentResponse]:
    """Create a tenant-scoped AI agent."""
    created = agent_service.create_agent(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message="Agent created.", data=created)


@router.get(
    "",
    response_model=ApiResponse[PaginatedResponse[AgentResponse]],
    summary="List AI agents",
    description="List paginated AI agents scoped to the authenticated organization.",
)
def list_agents(
    include_inactive: bool = Query(default=False),
    pagination: PaginationParams = Depends(get_pagination_params),
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[PaginatedResponse[AgentResponse]]:
    """List tenant-scoped AI agents."""
    page = agent_service.list_agents(
        tenant=tenant,
        pagination=pagination,
        include_inactive=include_inactive,
    )
    return ApiResponse(success=True, data=page)


@router.patch(
    "/priorities",
    response_model=ApiResponse[dict[str, int]],
    summary="Update agent display priorities",
)
def update_agent_priorities(
    payload: AgentPrioritiesUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[dict[str, int]]:
    """Persist display priority ordering for workspace/admin agents."""
    updated = agent_service.update_priorities(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message="Agent order updated.", data=updated)


@router.get(
    "/{agent_id}",
    response_model=ApiResponse[AgentResponse],
    summary="Get an AI agent",
    description="Fetch one specialized AI agent by UUID within organization scope.",
)
def get_agent(
    agent_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[AgentResponse]:
    """Fetch one organization-scoped AI agent."""
    agent = agent_service.get_agent(tenant=tenant, agent_id=agent_id)
    return ApiResponse(success=True, data=agent)


@router.patch(
    "/{agent_id}",
    response_model=ApiResponse[AgentResponse],
    summary="Update an AI agent",
    description="Update system prompt, knowledge base bindings, or model options for an AI agent.",
)
def update_agent(
    agent_id: UUID,
    payload: AgentUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[AgentResponse]:
    """Partially update an organization-scoped AI agent."""
    updated = agent_service.update_agent(tenant=tenant, agent_id=agent_id, payload=payload)
    return ApiResponse(success=True, message="Agent updated.", data=updated)


@router.delete(
    "/{agent_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete an AI agent",
    description="Delete an AI agent within organization scope.",
)
def delete_agent(
    agent_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
) -> ApiResponse[dict[str, str]]:
    """Delete an organization-scoped AI agent."""
    agent_service.delete_agent(tenant=tenant, agent_id=agent_id)
    return ApiResponse(success=True, data={"id": str(agent_id), "status": "deleted"})


@router.post(
    "/{agent_id}/chat",
    response_model=ApiResponse[ChatMessageResponse],
    summary="Chat directly with a specialized AI agent",
    description=(
        "Execute a chat turn bound to an AI agent's system prompt, model settings, and "
        "assigned knowledge bases. Supports both JSON and SSE streaming."
    ),
)
async def chat_with_agent(
    agent_id: UUID,
    payload: AgentChatRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    agent_service: AgentService = Depends(get_agent_service),
    chat_service: ChatService = Depends(get_chat_service),
) -> ApiResponse[ChatMessageResponse] | StreamingResponse:
    """Bind an Agent's defaults and delegate execution to ChatService."""
    agent = agent_service.get_active_agent_entity(tenant=tenant, agent_id=agent_id)
    chat_payload = ChatQueryRequest(
        conversation_id=payload.conversation_id,
        agent_id=agent.id,
        knowledge_base_ids=(
            payload.knowledge_base_ids
            if payload.knowledge_base_ids is not None
            else agent.knowledge_base_ids
        ),
        message=payload.message,
        provider=payload.provider if payload.provider is not None else agent.model_provider,
        model=payload.model if payload.model is not None else agent.model_name,
        stream=payload.stream,
        allow_general_fallback=(
            payload.allow_general_fallback
            if payload.allow_general_fallback is not None
            else agent.allow_general_fallback
        ),
    )

    if chat_payload.stream:
        return StreamingResponse(
            chat_service.stream_message(tenant, chat_payload),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    reply = await chat_service.send_message(tenant, chat_payload)
    return ApiResponse(success=True, data=reply)
