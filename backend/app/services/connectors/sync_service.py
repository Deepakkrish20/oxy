"""Service syncing external connector resources into MinIO + Celery ingestion."""

from typing import Any
from uuid import UUID

from app.core.context import TenantContext
from app.schemas.documents import DocumentUploadResponse
from app.services.connectors.base import ConnectorRegistry
from app.services.documents.service import DocumentService


class ConnectorSyncService:
    """Fetches external resources and feeds them into DocumentService."""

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

    async def sync_to_knowledge_base(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        connector_type: str,
        config: dict[str, Any],
    ) -> list[DocumentUploadResponse]:
        """Fetch resources from connector_type and enqueue each into MinIO + Celery."""
        connector = self._registry.get(connector_type)
        resources = await connector.fetch_resources(config)

        uploaded: list[DocumentUploadResponse] = []
        for resource in resources:
            result = self._document_service.upload_document(
                tenant=tenant,
                knowledge_base_id=knowledge_base_id,
                filename=resource.filename,
                content_type=resource.content_type,
                data=resource.content_bytes,
                title=resource.title,
            )
            uploaded.append(result)
        return uploaded
