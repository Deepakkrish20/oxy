"""Optional local Ollama embedding adapter using HTTPX /api/embed."""

from typing import Any

import httpx

from app.core.exceptions import ExternalServiceException
from app.services.embeddings.base import EmbeddingProviderInterface


class OllamaEmbeddingProvider(EmbeddingProviderInterface):
    """Generates embeddings via a local Ollama server (/api/embed)."""

    provider_name = "ollama"

    def __init__(
        self,
        base_url: str = "http://localhost:11434",
        model_name: str = "nomic-embed-text",
        dimensions: int = 768,
        timeout_seconds: float = 30.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self.model_name = model_name
        self.dimensions = dimensions
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        payload = {"model": self.model_name, "input": texts}
        timeout = httpx.Timeout(timeout=self._timeout_seconds, connect=5.0)
        try:
            async with httpx.AsyncClient(timeout=timeout, transport=self._transport) as client:
                response = await client.post(f"{self._base_url}/api/embed", json=payload)
                response.raise_for_status()
                data = response.json()
        except httpx.HTTPError as exc:
            raise ExternalServiceException(
                "Ollama embedding request failed.", details=type(exc).__name__
            ) from exc

        embeddings = data.get("embeddings")
        if not isinstance(embeddings, list) or len(embeddings) != len(texts):
            raise ExternalServiceException("Ollama returned malformed embeddings payload.")
        return embeddings

    async def check_health(self) -> dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=3.0, transport=self._transport) as client:
                response = await client.get(f"{self._base_url}/api/tags")
                response.raise_for_status()
                return {
                    "status": "healthy",
                    "provider": self.provider_name,
                    "model": self.model_name,
                }
        except httpx.HTTPError as exc:
            return {
                "status": "unhealthy",
                "provider": self.provider_name,
                "error": type(exc).__name__,
            }
