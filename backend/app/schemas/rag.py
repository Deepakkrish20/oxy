"""Shared data contracts between Document Processing (Member 3) and AI/RAG (Member 1)."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class DocumentChunkDTO(BaseModel):
    """Canonical chunk payload passed from document extraction to embedding/RAG pipelines."""

    document_id: UUID
    organization_id: UUID
    knowledge_base_id: UUID
    chunk_index: int = Field(..., ge=0)
    content: str = Field(..., min_length=1)
    metadata: dict[str, Any] = Field(default_factory=dict)
    embedding: list[float] | None = None
    embedding_model: str | None = None


class RetrievalQueryDTO(BaseModel):
    """Tenant-scoped semantic retrieval query contract with optional KB and metadata filters."""

    organization_id: UUID
    knowledge_base_ids: list[UUID] = Field(default_factory=list)
    query: str = Field(..., min_length=1)
    top_k: int = Field(default=5, ge=1, le=50)
    metadata_filters: dict[str, str | int | float | bool] = Field(default_factory=dict)
    min_score: float | None = Field(default=None, ge=-1.0, le=1.0)
    include_hidden: bool = Field(default=False)


class RetrievedChunkDTO(BaseModel):
    """Chunk returned from vector search with similarity score."""

    chunk: DocumentChunkDTO
    score: float
