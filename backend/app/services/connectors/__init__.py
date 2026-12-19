"""External data-source connector interfaces and implementations (Owned by Member 3)."""

from app.services.connectors.base import (
    ConnectorRegistry,
    ExternalConnectorInterface,
    SyncedResource,
)
from app.services.connectors.github_connector import GitHubConnector
from app.services.connectors.google_drive_connector import GoogleDriveConnector
from app.services.connectors.notion_connector import NotionConnector
from app.services.connectors.schedule_service import ConnectorManagementService
from app.services.connectors.slack_connector import SlackConnector
from app.services.connectors.sync_service import ConnectorSyncService, SyncBatchStats
from app.services.connectors.web_connector import WebURLConnector


def build_default_connector_registry() -> ConnectorRegistry:
    """Create a ConnectorRegistry with built-in open-source enterprise connectors."""
    registry = ConnectorRegistry()
    registry.register(WebURLConnector())
    registry.register(GitHubConnector())
    registry.register(GoogleDriveConnector())
    registry.register(NotionConnector())
    registry.register(SlackConnector())
    return registry


__all__ = [
    "ConnectorManagementService",
    "ConnectorRegistry",
    "ConnectorSyncService",
    "ExternalConnectorInterface",
    "GitHubConnector",
    "GoogleDriveConnector",
    "NotionConnector",
    "SlackConnector",
    "SyncBatchStats",
    "SyncedResource",
    "WebURLConnector",
    "build_default_connector_registry",
]
