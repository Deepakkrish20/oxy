"""Schemas for external connector discovery, saved schedules, and sync execution runs."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.documents import DocumentUploadResponse


class ConnectorDescriptor(BaseModel):
    """Metadata describing an available external connector."""

    connector_type: str
    display_name: str
    description: str


class ConnectorSyncRequest(BaseModel):
    """Request to run an ad-hoc external sync into a knowledge base."""

    knowledge_base_id: UUID
    connector_type: str = Field(..., min_length=2, max_length=64)
    config: dict[str, Any] = Field(default_factory=dict)


class ConnectorSyncResponse(BaseModel):
    """Summary of documents synced and queued into MinIO + Celery."""

    connector_type: str
    knowledge_base_id: UUID
    synced_count: int = Field(..., ge=0)
    skipped_count: int = Field(default=0, ge=0)
    documents: list[DocumentUploadResponse]


class ConnectorConfigCreateRequest(BaseModel):
    """Payload to save a reusable (optionally scheduled) external connector integration."""

    knowledge_base_id: UUID
    connector_type: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=1, max_length=255)
    config: dict[str, Any] = Field(default_factory=dict)
    credentials: dict[str, Any] = Field(
        default_factory=dict,
        description="Secret tokens (e.g. token, access_token, refresh_token) encrypted at rest.",
    )
    sync_interval_minutes: int | None = Field(
        default=None,
        ge=5,
        le=10080,
        description="Optional recurring interval in minutes (null = manual only).",
    )
    is_enabled: bool = Field(default=True)


class ConnectorConfigUpdateRequest(BaseModel):
    """Payload to partially update a saved connector configuration or schedule."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    config: dict[str, Any] | None = Field(default=None)
    credentials: dict[str, Any] | None = Field(default=None)
    sync_interval_minutes: int | None = Field(default=None, ge=5, le=10080)
    clear_schedule: bool = Field(default=False)
    is_enabled: bool | None = Field(default=None)


class ConnectorConfigResponse(BaseModel):
    """Safe serialized view of a saved connector (never exposes stored secrets)."""

    id: UUID
    organization_id: UUID
    knowledge_base_id: UUID
    connector_type: str
    name: str
    config: dict[str, Any]
    has_credentials: bool
    sync_interval_minutes: int | None = None
    is_enabled: bool
    last_sync_at: datetime | None = None
    next_sync_at: datetime | None = None
    last_sync_status: str
    last_error: str | None = None
    created_at: datetime
    updated_at: datetime


class ConnectorSyncRunResponse(BaseModel):
    """Audit record for a single manual or scheduled connector sync run."""

    id: UUID
    connector_config_id: UUID
    trigger_type: Literal["manual", "scheduled"] | str
    status: str
    items_fetched: int
    items_synced: int
    items_skipped: int
    error_message: str | None = None
    started_at: datetime
    completed_at: datetime | None = None


class IndexingThroughputBin(BaseModel):
    """Single time-bucket throughput point for Indexing Status bar chart."""

    label: str
    docs_synced: int = 0
    docs_skipped: int = 0
    failed_runs: int = 0


class IndexingConnectorRowResponse(BaseModel):
    """Enriched connector row combining schedule config, KB name, doc counts, and latest run."""

    config: ConnectorConfigResponse
    knowledge_base_name: str | None = None
    docs_count: int = 0
    indexed_docs_count: int = 0
    pending_docs_count: int = 0
    failed_docs_count: int = 0
    latest_run: ConnectorSyncRunResponse | None = None
    recent_runs: list[ConnectorSyncRunResponse] = Field(default_factory=list)


class IndexingActivityItem(BaseModel):
    """Recent workspace sync event for the Indexing Activity feed."""

    run_id: UUID
    connector_config_id: UUID
    connector_name: str
    connector_type: str
    trigger_type: str
    status: str
    items_synced: int
    items_skipped: int
    error_message: str | None = None
    started_at: datetime
    completed_at: datetime | None = None


class IndexingOverviewResponse(BaseModel):
    """Fleet-wide indexing overview metrics, throughput chart bins, connectors, and feed."""

    window: Literal["1h", "24h", "7d"] = "24h"
    active_connectors: int = 0
    paused_connectors: int = 0
    failing_connectors: int = 0
    running_connectors: int = 0
    total_docs_indexed: int = 0
    pending_docs_count: int = 0
    failed_docs_count: int = 0
    throughput_bins: list[IndexingThroughputBin] = Field(default_factory=list)
    connectors: list[IndexingConnectorRowResponse] = Field(default_factory=list)
    recent_activity: list[IndexingActivityItem] = Field(default_factory=list)
