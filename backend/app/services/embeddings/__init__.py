"""Embedding provider interface and orchestration service (Owned by Member 1)."""

from app.services.embeddings.base import (
    EmbeddingDimensionMismatchError,
    EmbeddingModelMismatchError,
    EmbeddingProviderInterface,
)
from app.services.embeddings.local_provider import LocalHashEmbeddingProvider
from app.services.embeddings.ollama_provider import OllamaEmbeddingProvider
from app.services.embeddings.service import EmbeddingService

__all__ = [
    "EmbeddingDimensionMismatchError",
    "EmbeddingModelMismatchError",
    "EmbeddingProviderInterface",
    "EmbeddingService",
    "LocalHashEmbeddingProvider",
    "OllamaEmbeddingProvider",
]
