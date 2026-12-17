"""Abstract embedding provider interface and dimension validation exceptions."""

from abc import ABC, abstractmethod
from typing import Any

from fastapi import status

from app.core.exceptions import AppException


class EmbeddingDimensionMismatchError(AppException):
    """Raised when an embedding vector or provider does not match expected dimensions."""

    def __init__(self, expected: int, actual: int, context: str = "embedding") -> None:
        super().__init__(
            message=(f"Incompatible {context} dimensions: expected {expected}, received {actual}."),
            code="EMBEDDING_DIMENSION_MISMATCH",
            status_code=status.HTTP_400_BAD_REQUEST,
            details={"expected": expected, "actual": actual},
        )


class EmbeddingModelMismatchError(AppException):
    """Raised when chunk embedding metadata conflicts with the configured model."""

    def __init__(self, expected: str, actual: str) -> None:
        super().__init__(
            message=f"Incompatible embedding model: expected '{expected}', received '{actual}'.",
            code="EMBEDDING_MODEL_MISMATCH",
            status_code=status.HTTP_400_BAD_REQUEST,
            details={"expected": expected, "actual": actual},
        )


class EmbeddingProviderInterface(ABC):
    """Contract for replaceable local or remote embedding providers."""

    provider_name: str
    model_name: str
    dimensions: int

    @abstractmethod
    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Generate dense embedding vectors for a batch of text strings."""

    @abstractmethod
    async def check_health(self) -> dict[str, Any]:
        """Verify embedding provider readiness."""
