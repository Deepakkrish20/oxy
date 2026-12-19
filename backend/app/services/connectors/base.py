"""Abstract external connector contract and registry."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from app.core.exceptions import BadRequestException


@dataclass(frozen=True)
class SyncedResource:
    """Normalized document fetched from an external data source."""

    filename: str
    title: str
    content_bytes: bytes
    content_type: str
    source_url: str
    metadata: dict[str, Any] = field(default_factory=dict)
    external_id: str | None = None
    content_hash: str | None = None


class ExternalConnectorInterface(ABC):
    """Contract for external source connectors feeding the MinIO + Celery pipeline."""

    connector_type: str
    display_name: str
    description: str

    def validate_config(self, config: dict[str, Any]) -> None:
        """Validate connector configuration fields before saving or executing sync."""
        return None

    @abstractmethod
    async def fetch_resources(self, config: dict[str, Any]) -> list[SyncedResource]:
        """Fetch raw document payloads from an external source according to config."""


class ConnectorRegistry:
    """Registry mapping connector_type keys to ExternalConnectorInterface adapters."""

    def __init__(self) -> None:
        self._connectors: dict[str, ExternalConnectorInterface] = {}

    def register(self, connector: ExternalConnectorInterface) -> None:
        self._connectors[connector.connector_type] = connector

    def list_connectors(self) -> list[ExternalConnectorInterface]:
        return [self._connectors[key] for key in sorted(self._connectors.keys())]

    def get(self, connector_type: str) -> ExternalConnectorInterface:
        if connector_type not in self._connectors:
            available = ", ".join(sorted(self._connectors.keys()))
            raise BadRequestException(
                f"Unsupported connector '{connector_type}'. Available: {available}."
            )
        return self._connectors[connector_type]
