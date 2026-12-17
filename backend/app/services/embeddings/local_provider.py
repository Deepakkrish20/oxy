"""Deterministic zero-dependency local feature-hashing embedding adapter."""

import hashlib
import math
import re
from typing import Any

from app.services.embeddings.base import EmbeddingProviderInterface

_TOKEN_RE = re.compile(r"[a-z0-9]+")


class LocalHashEmbeddingProvider(EmbeddingProviderInterface):
    """Lightweight offline local embedder using signed feature hashing and L2 normalization.

    Suitable for zero-cost development, deterministic testing, and lexical semantic matching
    without downloading multi-gigabyte ML model weights.
    """

    provider_name = "local_hash"

    def __init__(self, model_name: str = "local-hash-v1", dimensions: int = 1536) -> None:
        if dimensions < 1:
            raise ValueError("Embedding dimensions must be >= 1.")
        self.model_name = model_name
        self.dimensions = dimensions

    def _embed_single(self, text: str) -> list[float]:
        vector = [0.0] * self.dimensions
        tokens = _TOKEN_RE.findall(text.lower())
        if not tokens:
            return vector

        # Include unigrams and bigrams so phrase overlap boosts similarity
        features = list(tokens) + [
            f"{tokens[idx]}_{tokens[idx + 1]}" for idx in range(len(tokens) - 1)
        ]

        for feature in features:
            digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
            bucket = int.from_bytes(digest[:4], "big") % self.dimensions
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vector[bucket] += sign

        norm = math.sqrt(sum(val * val for val in vector))
        if norm > 0.0:
            vector = [val / norm for val in vector]
        return vector

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        return [self._embed_single(text) for text in texts]

    async def check_health(self) -> dict[str, Any]:
        return {
            "status": "healthy",
            "provider": self.provider_name,
            "model": self.model_name,
            "dimensions": self.dimensions,
        }
