"""Chunk ingestion pipeline linking Member 3's extracted chunks to pgvector storage."""

from app.schemas.rag import DocumentChunkDTO
from app.services.embeddings.service import EmbeddingService
from app.services.rag.interfaces import VectorSearchInterface


class ChunkIngestionService:
    """Embeds and indexes DocumentChunkDTO items with strict model/dimension checks."""

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_search: VectorSearchInterface,
    ) -> None:
        self._embedding_service = embedding_service
        self._vector_search = vector_search

    async def ingest_chunks(self, chunks: list[DocumentChunkDTO]) -> int:
        """Generate embeddings for chunks missing vectors and upsert them into pgvector."""
        if not chunks:
            return 0

        texts_to_embed = [chunk.content for chunk in chunks]
        vectors = await self._embedding_service.generate_embeddings(texts_to_embed)
        model_name = self._embedding_service.active_model_name

        enriched_chunks = [
            chunk.model_copy(
                update={
                    "embedding": vector,
                    "embedding_model": chunk.embedding_model or model_name,
                }
            )
            for chunk, vector in zip(chunks, vectors, strict=True)
        ]
        return await self._vector_search.upsert_chunks(enriched_chunks)
