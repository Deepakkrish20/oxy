"""RAG pipeline interfaces, vector store, ingestion, and orchestrator (Owned by Member 1)."""

from app.services.rag.context import ConstructedContext, ContextBuilder
from app.services.rag.history import ConversationHistoryBuilder
from app.services.rag.ingestion import ChunkIngestionService
from app.services.rag.intent import ChatIntent, ConversationIntentRouter
from app.services.rag.interfaces import RetrievalServiceInterface, VectorSearchInterface
from app.services.rag.orchestrator import (
    EMPTY_RETRIEVAL_MESSAGE,
    RAGOrchestrator,
    RAGResponse,
    RetrievalService,
)
from app.services.rag.permissions import RetrievalPermissions, apply_permission_filters
from app.services.rag.search import DocumentSearchService
from app.services.rag.vector_store import PgVectorSearchService, verify_kb_scope

__all__ = [
    "ChatIntent",
    "ChunkIngestionService",
    "ConstructedContext",
    "ContextBuilder",
    "ConversationHistoryBuilder",
    "ConversationIntentRouter",
    "DocumentSearchService",
    "EMPTY_RETRIEVAL_MESSAGE",
    "PgVectorSearchService",
    "RAGOrchestrator",
    "RAGResponse",
    "RetrievalPermissions",
    "RetrievalService",
    "RetrievalServiceInterface",
    "VectorSearchInterface",
    "apply_permission_filters",
    "verify_kb_scope",
]
