"""Version 1 API router aggregating modular feature routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    agents,
    chat,
    connectors,
    documents,
    health,
    knowledge_bases,
    search,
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
api_v1_router.include_router(chat.router)
api_v1_router.include_router(documents.router)
api_v1_router.include_router(knowledge_bases.router)
api_v1_router.include_router(connectors.router)
api_v1_router.include_router(agents.router)
api_v1_router.include_router(search.router)
