"""Version 1 API router aggregating modular feature routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin_access,
    agents,
    auth,
    automations,
    chat,
    connectors,
    document_sets,
    documents,
    health,
    integrations,
    knowledge_bases,
    llm_providers,
    projects,
    research,
    search,
    security_audit,
    skills,
    usage,
    workspace_settings,
)
from app.schemas.common import ErrorResponse

STANDARD_ERROR_RESPONSES = {
    400: {"model": ErrorResponse, "description": "Bad request or domain rule error"},
    401: {"model": ErrorResponse, "description": "Authentication required"},
    403: {"model": ErrorResponse, "description": "Permission denied"},
    404: {"model": ErrorResponse, "description": "Resource not found"},
    422: {"model": ErrorResponse, "description": "Request validation failed"},
    500: {"model": ErrorResponse, "description": "Internal server error"},
    501: {"model": ErrorResponse, "description": "Contract endpoint not yet implemented"},
}

api_v1_router = APIRouter(responses=STANDARD_ERROR_RESPONSES)
api_v1_router.include_router(health.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(admin_access.router)
api_v1_router.include_router(chat.router)
api_v1_router.include_router(documents.router)
api_v1_router.include_router(document_sets.router)
api_v1_router.include_router(knowledge_bases.router)
api_v1_router.include_router(projects.router)
api_v1_router.include_router(connectors.router)
api_v1_router.include_router(agents.router)
api_v1_router.include_router(skills.router)
api_v1_router.include_router(integrations.router)
api_v1_router.include_router(search.router)
api_v1_router.include_router(research.router)
api_v1_router.include_router(automations.router)
api_v1_router.include_router(usage.router)
api_v1_router.include_router(llm_providers.router)
api_v1_router.include_router(workspace_settings.router)
api_v1_router.include_router(security_audit.router)
