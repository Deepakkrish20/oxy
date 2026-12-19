"""Service syncing external connector resources into MinIO + Celery ingestion."""

import hashlib
from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from app.core.context import TenantContext
from app.schemas.documents import DocumentUploadResponse
from app.services.connectors.base import ConnectorRegistry
from app.services.documents.service import DocumentService


@dataclass(frozen=True)
class SyncBatchStats:
    """Detailed counts for incremental & idempotent connector sync batches."""

    items_fetched: int
    items_synced: int
    items_skipped: int
    documents: list[DocumentUploadResponse] = field(default_factory=list)


class ConnectorSyncService:
    """Fetches external resources and feeds them into DocumentService with SHA-256 deduplication."""

    def __init__(
        self,
        registry: ConnectorRegistry,
        document_service: DocumentService,
    ) -> None:
        self._registry = registry
        self._document_service = document_service

    def list_supported_connectors(self) -> list[dict[str, str]]:
        """Describe all registered external connectors."""
        return [
            {
                "connector_type": c.connector_type,
                "display_name": c.display_name,
                "description": c.description,
            }
            for c in self._registry.list_connectors()
        ]

    async def sync_to_knowledge_base_with_stats(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        connector_type: str,
        config: dict[str, Any],
    ) -> SyncBatchStats:
        """Fetch resources from connector_type, skip unchanged checksums, and queue updates."""
        connector = self._registry.get(connector_type)
        resources = await connector.fetch_resources(config)

        uploaded: list[DocumentUploadResponse] = []
        skipped = 0

        for resource in resources:
            checksum = (
                resource.content_hash
                or hashlib.sha256(resource.content_bytes).hexdigest()
            )
            ext_id = resource.external_id or (
                f"{connector_type}:{resource.source_url}" if resource.source_url else None
            )

            if ext_id is not None:
                existing = self._document_service.find_by_external_source(
                    tenant.organization_id, knowledge_base_id, ext_id
                )
                if existing is not None:
                    if existing.content_sha256 == checksum and existing.status != "failed":
                        skipped += 1
                        continue
                    self._document_service.delete_document(tenant, existing.id)

            result = self._document_service.upload_document(
                tenant=tenant,
                knowledge_base_id=knowledge_base_id,
                filename=resource.filename,
                content_type=resource.content_type,
                data=resource.content_bytes,
                title=resource.title,
                external_source_id=ext_id,
                content_sha256=checksum,
            )
            uploaded.append(result)

        return SyncBatchStats(
            items_fetched=len(resources),
            items_synced=len(uploaded),
            items_skipped=skipped,
            documents=uploaded,
        )

    async def sync_to_knowledge_base(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        connector_type: str,
        config: dict[str, Any],
    ) -> list[DocumentUploadResponse]:
        """Fetch resources from connector_type and enqueue each into MinIO + Celery."""
        stats = await self.sync_to_knowledge_base_with_stats(
            tenant=tenant,
            knowledge_base_id=knowledge_base_id,
            connector_type=connector_type,
            config=config,
        )
        return stats.documents
