"""Request and response contracts for direct semantic document search."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class SemanticSearchRequest(BaseModel):
    """Standalone permission-aware semantic retrieval request."""

    query: str = Field(..., min_length=1, max_length=4000)
    knowledge_base_ids: list[UUID] = Field(
        default_factory=list,
        description="Optional knowledge base UUID filter; constrained by user RBAC scope.",
    )
    top_k: int = Field(default=5, ge=1, le=50)
    min_score: float | None = Field(default=None, ge=-1.0, le=1.0)
    metadata_filters: dict[str, str | int | float | bool] = Field(default_factory=dict)


class SemanticSearchResultItem(BaseModel):
    """Single ranked document chunk hit returned by semantic search."""

    document_id: UUID
    document_title: str | None = None
    knowledge_base_id: UUID
    chunk_index: int = Field(..., ge=0)
    score: float
    content: str
    metadata: dict[str, Any] = Field(default_factory=dict)


class SemanticSearchResponse(BaseModel):
    """Pageless ranked semantic search results with active embedding metadata."""

    query: str
    total: int
    embedding_provider: str
    embedding_model: str
    items: list[SemanticSearchResultItem]
