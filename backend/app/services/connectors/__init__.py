"""External data-source connector interfaces and implementations (Owned by Member 3)."""

from app.services.connectors.base import (
    ConnectorRegistry,
    ExternalConnectorInterface,
    SyncedResource,
)
from app.services.connectors.github_connector import GitHubConnector
from app.services.connectors.sync_service import ConnectorSyncService
from app.services.connectors.web_connector import WebURLConnector


def build_default_connector_registry() -> ConnectorRegistry:
    """Create a ConnectorRegistry with built-in open-source connectors."""
    registry = ConnectorRegistry()
    registry.register(WebURLConnector())
    registry.register(GitHubConnector())
    return registry


__all__ = [
    "ConnectorRegistry",
    "ConnectorSyncService",
    "ExternalConnectorInterface",
    "GitHubConnector",
    "SyncedResource",
    "WebURLConnector",
    "build_default_connector_registry",
]
