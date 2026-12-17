"""Unit tests for replaceable embedding providers and dimension compatibility checks."""

import json
import math

import httpx
import pytest

from app.core.config import Settings
from app.core.exceptions import AppException, ExternalServiceException
from app.services.embeddings import (
    EmbeddingDimensionMismatchError,
    EmbeddingProviderInterface,
    EmbeddingService,
    LocalHashEmbeddingProvider,
    OllamaEmbeddingProvider,
)


def _embedding_settings(**overrides) -> Settings:
    params = {
        "SECRET_KEY": "test-secret-key-at-least-32-chars-long",
        "DATABASE_URL": "sqlite+pysqlite:///:memory:",
        "MINIO_ACCESS_KEY": "k",
        "MINIO_SECRET_KEY": "s",
        "EMBEDDING_PROVIDER": "local_hash",
        "EMBEDDING_MODEL_NAME": "local-hash-v1",
        "EMBEDDING_DIMENSIONS": 1536,
    }
    params.update(overrides)
    return Settings(**params)


async def test_local_hash_embedding_provider_deterministic_and_normalized() -> None:
    provider = LocalHashEmbeddingProvider(dimensions=1536)
    vectors = await provider.embed_texts(
        [
            "Enterprise security policy and access control",
            "Enterprise security policy and access control",
            "Cafeteria lunch menu schedule",
        ]
    )
    assert len(vectors) == 3
    assert all(len(v) == 1536 for v in vectors)
    assert vectors[0] == vectors[1]
    assert vectors[0] != vectors[2]

    norm = math.sqrt(sum(val * val for val in vectors[0]))
    assert math.isclose(norm, 1.0, rel_tol=1e-6)


async def test_embedding_service_rejects_incompatible_dimensions() -> None:
    service = EmbeddingService(expected_dimensions=1536, settings=_embedding_settings())
    wrong_provider = LocalHashEmbeddingProvider(dimensions=384)

    with pytest.raises(EmbeddingDimensionMismatchError) as exc_info:
        service.set_provider(wrong_provider)
    assert exc_info.value.code == "EMBEDDING_DIMENSION_MISMATCH"
    assert exc_info.value.details == {"expected": 1536, "actual": 384}

    class BrokenDimensionProvider(EmbeddingProviderInterface):
        provider_name = "broken"
        model_name = "broken-v1"
        dimensions = 1536

        async def embed_texts(self, texts: list[str]) -> list[list[float]]:
            return [[0.1, 0.2] for _ in texts]

        async def check_health(self) -> dict[str, str]:
            return {"status": "healthy"}

    service.set_provider(BrokenDimensionProvider())
    with pytest.raises(EmbeddingDimensionMismatchError):
        await service.generate_embeddings(["test"])


async def test_embedding_service_requires_provider_when_none() -> None:
    service = EmbeddingService(settings=_embedding_settings(EMBEDDING_PROVIDER="none"))
    with pytest.raises(AppException) as exc_info:
        await service.generate_embeddings(["hello"])
    assert exc_info.value.code == "EMBEDDING_PROVIDER_NOT_CONFIGURED"


async def test_ollama_embedding_provider_mock_and_error_mapping() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        if payload.get("model") == "fail-model":
            return httpx.Response(500, json={"error": "failed"})
        return httpx.Response(200, json={"embeddings": [[0.25, 0.5, 0.75, 0.1]]})

    provider = OllamaEmbeddingProvider(
        model_name="nomic-embed-text",
        dimensions=4,
        transport=httpx.MockTransport(handler),
    )
    vectors = await provider.embed_texts(["hello"])
    assert vectors == [[0.25, 0.5, 0.75, 0.1]]

    failing = OllamaEmbeddingProvider(
        model_name="fail-model",
        dimensions=4,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(ExternalServiceException):
        await failing.embed_texts(["hello"])
