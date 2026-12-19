"""Replaceable reranker interface and zero-cost cross-signal semantic reranker."""

import re
from abc import ABC, abstractmethod

from app.schemas.rag import RetrievedChunkDTO

_TERM_RE = re.compile(r"[a-z0-9]{2,}")
_STOPWORDS = frozenset(
    {
        "the",
        "is",
        "are",
        "was",
        "were",
        "what",
        "which",
        "who",
        "when",
        "where",
        "how",
        "for",
        "and",
        "with",
        "that",
        "this",
        "from",
        "about",
        "into",
        "does",
        "can",
        "have",
    }
)


class RerankerInterface(ABC):
    """Contract for second-stage reranking of candidate retrieved chunks."""

    @abstractmethod
    async def rerank(
        self,
        query: str,
        candidates: list[RetrievedChunkDTO],
        top_k: int,
    ) -> list[RetrievedChunkDTO]:
        """Score and reorder candidate chunks descending by query relevance."""


class CrossSignalReranker(RerankerInterface):
    """Zero-cost local reranker blending retrieval score, token coverage, and phrase matches."""

    def __init__(self, retrieval_weight: float = 0.65, lexical_weight: float = 0.35) -> None:
        self._retrieval_weight = retrieval_weight
        self._lexical_weight = lexical_weight

    @staticmethod
    def _lexical_cross_score(query: str, content: str) -> float:
        q_lower = " ".join(query.lower().split())
        c_lower = " ".join(content.lower().split())
        if not q_lower or not c_lower:
            return 0.0

        raw_terms = _TERM_RE.findall(q_lower)
        key_terms = [t for t in raw_terms if t not in _STOPWORDS] or raw_terms
        if not key_terms:
            return 0.0

        doc_terms = set(_TERM_RE.findall(c_lower))
        unique_q = set(key_terms)
        coverage = len(unique_q & doc_terms) / len(unique_q)

        phrase_bonus = 0.0
        if len(key_terms) >= 2:
            bigrams = [f"{key_terms[i]} {key_terms[i + 1]}" for i in range(len(key_terms) - 1)]
            bigram_hits = sum(1 for bg in bigrams if bg in c_lower)
            phrase_bonus = 0.25 * (bigram_hits / len(bigrams))

        if q_lower in c_lower:
            phrase_bonus = max(phrase_bonus, 0.3)

        return min(1.0, coverage + phrase_bonus)

    async def rerank(
        self,
        query: str,
        candidates: list[RetrievedChunkDTO],
        top_k: int,
    ) -> list[RetrievedChunkDTO]:
        if not candidates:
            return []

        reranked: list[RetrievedChunkDTO] = []
        for item in candidates:
            cross = self._lexical_cross_score(query, item.chunk.content)
            blended = round(
                min(
                    1.0,
                    max(
                        0.0,
                        (self._retrieval_weight * item.score) + (self._lexical_weight * cross),
                    ),
                ),
                4,
            )
            # Never let a high-confidence semantic match dip just below original base if aligned
            final_score = max(blended, round(item.score * 0.9, 4))

            meta = dict(item.chunk.metadata)
            meta["rerank_score"] = final_score
            updated_chunk = item.chunk.model_copy(update={"metadata": meta})
            reranked.append(RetrievedChunkDTO(chunk=updated_chunk, score=final_score))

        reranked.sort(
            key=lambda item: (
                -item.score,
                str(item.chunk.document_id),
                item.chunk.chunk_index,
            )
        )
        return reranked[:top_k]
