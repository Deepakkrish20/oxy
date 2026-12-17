"""Shared FastAPI dependency injection providers (Auth dependencies owned by Member 4)."""

from collections.abc import Generator
from uuid import UUID

from fastapi import Depends, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.api.dependencies.context import TenantContext
from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedException
from app.core.security import decode_token
from app.db.session import get_db
from app.schemas.common import PaginationParams
from app.services.chat.service import ChatService
from app.services.documents.storage import MinIOStorageService, ObjectStorageInterface
from app.services.embeddings.service import EmbeddingService
from app.services.llm.gateway import LLMGateway
from app.services.rag.orchestrator import RAGOrchestrator, RetrievalService
from app.services.rag.vector_store import PgVectorSearchService


def get_app_settings() -> Settings:
    """Provide validated application settings."""
    return get_settings()


def get_db_session() -> Generator[Session]:
    """Provide request-scoped SQLAlchemy session."""
    yield from get_db()


def get_storage_service() -> ObjectStorageInterface:
    """Provide object storage service instance."""
    return MinIOStorageService()


def get_llm_gateway() -> LLMGateway:
    """Provide provider-independent LLM gateway instance."""
    return LLMGateway()


def get_embedding_service(
    settings: Settings = Depends(get_app_settings),
) -> EmbeddingService:
    """Provide configured embedding service with dimension compatibility enforcement."""
    return EmbeddingService(settings=settings)


def get_vector_search_service(
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> PgVectorSearchService:
    """Provide tenant-scoped pgvector storage and retrieval service."""
    expected_model = (
        settings.EMBEDDING_MODEL_NAME if settings.EMBEDDING_PROVIDER != "none" else None
    )
    return PgVectorSearchService(
        db=db,
        dimensions=settings.EMBEDDING_DIMENSIONS,
        expected_model=expected_model,
    )


def get_retrieval_service(
    embedding_service: EmbeddingService = Depends(get_embedding_service),
    vector_search: PgVectorSearchService = Depends(get_vector_search_service),
) -> RetrievalService:
    """Provide high-level retrieval service wiring embeddings to pgvector."""
    return RetrievalService(
        embedding_service=embedding_service,
        vector_search=vector_search,
    )


def get_rag_orchestrator(
    retrieval_service: RetrievalService = Depends(get_retrieval_service),
    llm_gateway: LLMGateway = Depends(get_llm_gateway),
) -> RAGOrchestrator:
    """Provide provider-independent RAG orchestrator instance."""
    return RAGOrchestrator(
        retrieval_service=retrieval_service,
        llm_gateway=llm_gateway,
    )


def get_chat_service(
    db: Session = Depends(get_db_session),
    rag_orchestrator: RAGOrchestrator = Depends(get_rag_orchestrator),
) -> ChatService:
    """Provide request-scoped ChatService instance."""
    return ChatService(db=db, rag_orchestrator=rag_orchestrator)


def get_pagination_params(
    limit: int = Query(default=20, ge=1, le=100, description="Maximum items per page"),
    offset: int = Query(default=0, ge=0, description="Zero-based record offset"),
) -> PaginationParams:
    """Validate and provide standardized pagination parameters."""
    return PaginationParams(limit=limit, offset=offset)


_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_tenant_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> TenantContext:
    """Resolve authenticated TenantContext from JWT Bearer token using core security utils.

    Member 4 extends this dependency with database user/RBAC lookups without changing route
    signatures.
    """
    if credentials is None or not credentials.credentials:
        raise UnauthorizedException("Authentication credentials were not provided.")

    payload = decode_token(credentials.credentials)
    try:
        user_id = UUID(str(payload["sub"]))
        organization_id = UUID(str(payload["org_id"]))
    except (KeyError, ValueError, TypeError) as exc:
        raise UnauthorizedException("Token is missing valid user or organization claims.") from exc

    raw_kb_ids = payload.get("allowed_kb_ids")
    allowed_kb_ids: list[UUID] | None = None
    if isinstance(raw_kb_ids, list):
        try:
            allowed_kb_ids = [UUID(str(kb_id)) for kb_id in raw_kb_ids]
        except (ValueError, TypeError) as exc:
            raise UnauthorizedException("Token contains invalid knowledge base scope.") from exc

    return TenantContext(
        user_id=user_id,
        organization_id=organization_id,
        role=str(payload.get("role", "member")),
        allowed_knowledge_base_ids=allowed_kb_ids,
    )


__all__ = [
    "TenantContext",
    "get_app_settings",
    "get_chat_service",
    "get_current_tenant_context",
    "get_db_session",
    "get_embedding_service",
    "get_llm_gateway",
    "get_pagination_params",
    "get_rag_orchestrator",
    "get_retrieval_service",
    "get_storage_service",
    "get_vector_search_service",
]
