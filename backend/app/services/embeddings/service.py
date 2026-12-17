"""Embedding service enforcing model and vector dimension compatibility."""

from app.core.config import Settings, get_settings
from app.core.exceptions import AppException
from app.services.embeddings.base import (
    EmbeddingDimensionMismatchError,
    EmbeddingProviderInterface,
)
from app.services.embeddings.local_provider import LocalHashEmbeddingProvider
from app.services.embeddings.ollama_provider import OllamaEmbeddingProvider


class EmbeddingService:
    """Coordinates text-to-vector generation with strict dimension enforcement."""

    def __init__(
        self,
        provider: EmbeddingProviderInterface | None = None,
        expected_dimensions: int | None = None,
        settings: Settings | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._expected_dimensions = (
            expected_dimensions
            if expected_dimensions is not None
            else self._settings.EMBEDDING_DIMENSIONS
        )
        self._provider = provider or self._build_default_provider()

    def _build_default_provider(self) -> EmbeddingProviderInterface | None:
        mode = self._settings.EMBEDDING_PROVIDER
        if mode == "local_hash":
            return LocalHashEmbeddingProvider(
                model_name=self._settings.EMBEDDING_MODEL_NAME,
                dimensions=self._settings.EMBEDDING_DIMENSIONS,
            )
        if mode == "ollama":
            return OllamaEmbeddingProvider(
                base_url=self._settings.OLLAMA_BASE_URL,
                model_name=self._settings.EMBEDDING_MODEL_NAME,
                dimensions=self._settings.EMBEDDING_DIMENSIONS,
                timeout_seconds=self._settings.EMBEDDING_TIMEOUT_SECONDS,
            )
        return None

    @property
    def expected_dimensions(self) -> int:
        return self._expected_dimensions

    @property
    def active_model_name(self) -> str:
        if self._provider is None:
            raise AppException(
                message="No embedding provider is configured.",
                code="EMBEDDING_PROVIDER_NOT_CONFIGURED",
                status_code=503,
            )
        return self._provider.model_name

    def set_provider(self, provider: EmbeddingProviderInterface) -> None:
        """Attach a replacement embedding provider and verify dimension compatibility."""
        if provider.dimensions != self._expected_dimensions:
            raise EmbeddingDimensionMismatchError(
                expected=self._expected_dimensions,
                actual=provider.dimensions,
                context="provider",
            )
        self._provider = provider

    async def generate_embeddings(self, texts: list[str]) -> list[list[float]]:
        """Generate embeddings and verify every vector matches expected_dimensions."""
        if not texts:
            return []
        if self._provider is None:
            raise AppException(
                message="No embedding provider is configured.",
                code="EMBEDDING_PROVIDER_NOT_CONFIGURED",
                status_code=503,
            )
        if self._provider.dimensions != self._expected_dimensions:
            raise EmbeddingDimensionMismatchError(
                expected=self._expected_dimensions,
                actual=self._provider.dimensions,
                context="provider",
            )

        vectors = await self._provider.embed_texts(texts)
        for vector in vectors:
            if len(vector) != self._expected_dimensions:
                raise EmbeddingDimensionMismatchError(
                    expected=self._expected_dimensions,
                    actual=len(vector),
                    context="vector",
                )
        return vectors
