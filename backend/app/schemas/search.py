"""Request and response contracts for direct hybrid & semantic document search."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field


class SemanticSearchRequest(BaseModel):
    """Standalone permission-aware hybrid/vector/keyword retrieval request."""

    query: str = Field(..., min_length=1, max_length=4000)
    knowledge_base_ids: list[UUID] = Field(
        default_factory=list,
        description="Optional knowledge base UUID filter; constrained by user RBAC scope.",
    )
    document_set_ids: list[UUID] = Field(
        default_factory=list,
        description="Optional DocumentSet UUID filters expanding to their linked Knowledge Bases.",
    )
    include_hidden: bool = Field(
        default=False,
        description="Admin explorer toggle to include documents marked is_hidden=True.",
    )
    hidden_only: bool = Field(
        default=False,
        description="Admin explorer filter returning only hidden documents.",
    )
    top_k: int = Field(default=10, ge=1, le=50)
    min_score: float | None = Field(default=None, ge=-1.0, le=1.0)
    metadata_filters: dict[str, str | int | float | bool] = Field(default_factory=dict)
    source_types: list[str] = Field(
        default_factory=list,
        description="Optional source_type facet filter (e.g. pdf, word, web, sheet).",
    )
    time_range: Literal["all", "day", "week", "month", "year"] = Field(
        default="all",
        description="Filter hits by document updated_at recency.",
    )
    expand_query: bool = Field(
        default=False,
        description="When true, expand search query with related phrase variants.",
    )
    mode: Literal["hybrid", "vector", "keyword"] = Field(
        default="hybrid",
        description="Retrieval mode: hybrid (vector + FTS RRF), vector, or keyword.",
    )
    use_reranker: bool = Field(
        default=True,
        description="Apply cross-signal second-stage reranking to candidate chunks.",
    )


class SemanticSearchResultItem(BaseModel):
    """Single ranked document chunk hit returned by semantic/hybrid search."""

    document_id: UUID
    document_title: str | None = None
    knowledge_base_id: UUID
    knowledge_base_name: str | None = None
    content_type: str | None = None
    source_type: str = "file"
    source_url: str | None = None
    updated_at: datetime | None = None
    chunk_index: int = Field(..., ge=0)
    score: float
    boost: int = 0
    is_hidden: bool = False
    content: str
    highlights: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class SemanticSearchResponse(BaseModel):
    """Ranked search results paired with retrieval mode, facets, and embedding metadata."""

    query: str
    expanded_queries: list[str] = Field(default_factory=list)
    mode: Literal["hybrid", "vector", "keyword"] = "hybrid"
    reranked: bool = True
    total: int
    source_counts: dict[str, int] = Field(default_factory=dict)
    embedding_provider: str
    embedding_model: str
    items: list[SemanticSearchResultItem]
