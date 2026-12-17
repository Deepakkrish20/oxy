"""Vector search and retrieval interfaces for tenant-isolated RAG."""

from abc import ABC, abstractmethod

from app.schemas.rag import DocumentChunkDTO, RetrievalQueryDTO, RetrievedChunkDTO


class VectorSearchInterface(ABC):
    """Abstract pgvector/vector-store search and indexing contract."""

    @abstractmethod
    async def upsert_chunks(self, chunks: list[DocumentChunkDTO]) -> int:
        """Persist embedded chunks for an organization and return upserted count."""

    @abstractmethod
    async def similarity_search(
        self,
        query_vector: list[float],
        query: RetrievalQueryDTO,
    ) -> list[RetrievedChunkDTO]:
        """Run tenant-scoped nearest-neighbor search returning scored chunks."""


class RetrievalServiceInterface(ABC):
    """Abstract high-level retrieval contract combining embedding + vector search."""

    @abstractmethod
    async def retrieve(self, query: RetrievalQueryDTO) -> list[RetrievedChunkDTO]:
        """Retrieve relevant document chunks for a tenant-scoped query."""
