"""Hybrid search service combining pgvector cosine retrieval and FTS keyword search via RRF."""

from typing import Literal

from app.schemas.rag import RetrievalQueryDTO, RetrievedChunkDTO
from app.services.embeddings.service import EmbeddingService
from app.services.rag.vector_store import PgVectorSearchService

SearchMode = Literal["hybrid", "vector", "keyword"]


class HybridSearchService:
    """Executes vector, keyword, or Reciprocal Rank Fusion (RRF) hybrid retrieval."""

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_search: PgVectorSearchService,
        rrf_k: int = 60,
        vector_weight: float = 0.65,
    ) -> None:
        self._embedding_service = embedding_service
        self._vector_search = vector_search
        self._rrf_k = rrf_k
        self._vector_weight = vector_weight

    @staticmethod
    def _chunk_key(item: RetrievedChunkDTO) -> tuple[str, int]:
        return (str(item.chunk.document_id), item.chunk.chunk_index)

    def fuse_rankings(
        self,
        vector_hits: list[RetrievedChunkDTO],
        keyword_hits: list[RetrievedChunkDTO],
        top_k: int,
    ) -> list[RetrievedChunkDTO]:
        """Combine vector and lexical results using Reciprocal Rank Fusion (RRF)."""
        if not vector_hits and not keyword_hits:
            return []

        kw_weight = 1.0 - self._vector_weight
        max_possible_rrf = 1.0 / (self._rrf_k + 1)

        vec_by_key: dict[tuple[str, int], tuple[int, RetrievedChunkDTO]] = {}
        for rank, item in enumerate(vector_hits, start=1):
            vec_by_key[self._chunk_key(item)] = (rank, item)

        kw_by_key: dict[tuple[str, int], tuple[int, RetrievedChunkDTO]] = {}
        for rank, item in enumerate(keyword_hits, start=1):
            kw_by_key[self._chunk_key(item)] = (rank, item)

        all_keys = set(vec_by_key.keys()) | set(kw_by_key.keys())
        fused: list[RetrievedChunkDTO] = []

        for key in all_keys:
            rrf_raw = 0.0
            vec_score = 0.0
            kw_score = 0.0
            base_item: RetrievedChunkDTO | None = None

            if key in vec_by_key:
                v_rank, v_item = vec_by_key[key]
                rrf_raw += self._vector_weight / (self._rrf_k + v_rank)
                vec_score = v_item.score
                base_item = v_item

            if key in kw_by_key:
                k_rank, k_item = kw_by_key[key]
                rrf_raw += kw_weight / (self._rrf_k + k_rank)
                kw_score = min(1.0, max(0.0, k_item.score))
                if base_item is None:
                    base_item = k_item

            assert base_item is not None
            if key not in vec_by_key and kw_score < 0.35:
                continue

            rrf_norm = rrf_raw / max_possible_rrf
            best_signal = max(vec_score, kw_score)
            calibrated = round(
                min(1.0, max(vec_score, (0.55 * rrf_norm) + (0.45 * best_signal))),
                4,
            )

            enriched_meta = dict(base_item.chunk.metadata)
            enriched_meta["retrieval_signals"] = {
                "vector_score": round(vec_score, 4) if key in vec_by_key else None,
                "keyword_score": round(kw_score, 4) if key in kw_by_key else None,
                "rrf_score": round(rrf_raw, 6),
            }
            updated_chunk = base_item.chunk.model_copy(update={"metadata": enriched_meta})
            fused.append(RetrievedChunkDTO(chunk=updated_chunk, score=calibrated))

        fused.sort(
            key=lambda item: (
                -item.score,
                str(item.chunk.document_id),
                item.chunk.chunk_index,
            )
        )
        return fused[:top_k]

    async def search(
        self,
        query: RetrievalQueryDTO,
        mode: SearchMode = "hybrid",
    ) -> list[RetrievedChunkDTO]:
        """Run vector, keyword, or fused hybrid retrieval for an already-scoped query."""
        candidate_query = query.model_copy(update={"top_k": min(50, max(query.top_k * 2, 10))})

        if mode == "keyword":
            hits = await self._vector_search.keyword_search(candidate_query)
            return hits[: query.top_k]

        vectors = await self._embedding_service.generate_embeddings([query.query])
        if not vectors:
            return []

        vector_hits = await self._vector_search.similarity_search(vectors[0], candidate_query)
        if mode == "vector":
            return vector_hits[: query.top_k]

        # Hybrid: run lexical search without vector min_score filter so exact term hits still merge
        kw_query = candidate_query.model_copy(update={"min_score": None})
        keyword_hits = await self._vector_search.keyword_search(kw_query)
        return self.fuse_rankings(vector_hits, keyword_hits, top_k=query.top_k)
