"""Unit tests for Google Drive, Notion, Slack connectors, crypto, and incremental sync."""

import uuid

import httpx
import pytest
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.context import TenantContext
from app.core.crypto import decrypt_credentials, encrypt_credentials
from app.core.exceptions import AppException, BadRequestException, ExternalServiceException
from app.db.models import KnowledgeBase, Organization, User
from app.services.connectors import (
    ConnectorRegistry,
    ConnectorSyncService,
    GoogleDriveConnector,
    NotionConnector,
    SlackConnector,
    SyncedResource,
)
from app.services.connectors.base import ExternalConnectorInterface
from app.services.documents.service import DocumentService
from app.services.documents.storage import ObjectStorageInterface


class _MemoryStorage(ObjectStorageInterface):
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def ensure_bucket(self) -> None:
        return None

    def upload_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        self.objects[object_key] = data
        return object_key

    def download_bytes(self, object_key: str) -> bytes:
        return self.objects[object_key]

    def delete_object(self, object_key: str) -> None:
        self.objects.pop(object_key, None)

    def check_health(self) -> dict[str, str]:
        return {"status": "healthy"}


def test_credential_encryption_roundtrip_and_invalid_token() -> None:
    secret = "test-secret-key-at-least-32-chars-long"
    encrypted = encrypt_credentials({"token": "xoxb-secret", "refresh_token": "r1"}, secret)
    assert encrypted is not None
    assert "xoxb-secret" not in encrypted
    assert decrypt_credentials(encrypted, secret) == {"token": "xoxb-secret", "refresh_token": "r1"}

    with pytest.raises(AppException) as exc_info:
        decrypt_credentials("not-a-valid-fernet-token", secret)
    assert exc_info.value.code == "CREDENTIAL_DECRYPTION_ERROR"


async def test_google_drive_connector_oauth_export_and_binary_download() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/token":
            return httpx.Response(200, json={"access_token": "fresh-drive-token"})
        if request.url.path == "/drive/v3/files":
            assert request.headers["Authorization"] == "Bearer fresh-drive-token"
            return httpx.Response(
                200,
                json={
                    "files": [
                        {
                            "id": "gdoc1",
                            "name": "Engineering Spec",
                            "mimeType": "application/vnd.google-apps.document",
                            "webViewLink": "https://drive.google.com/file/d/gdoc1/view",
                        },
                        {
                            "id": "pdf1",
                            "name": "Security.pdf",
                            "mimeType": "application/pdf",
                        },
                    ]
                },
            )
        if request.url.path == "/drive/v3/files/gdoc1/export":
            return httpx.Response(200, content=b"Drive specification content")
        if request.url.path == "/drive/v3/files/pdf1":
            return httpx.Response(200, content=b"%PDF-mock-bytes")
        return httpx.Response(404)

    connector = GoogleDriveConnector(
        api_base_url="https://mock.googleapis.com/drive/v3",
        oauth_token_url="https://mock.googleapis.com/token",
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(BadRequestException):
        connector.validate_config({})

    resources = await connector.fetch_resources(
        {
            "folder_id": "folder-123",
            "refresh_token": "rtok",
            "client_id": "cid",
            "client_secret": "csec",
        }
    )
    assert len(resources) == 2
    assert resources[0].filename == "Engineering Spec.txt"
    assert resources[0].external_id == "gdrive:gdoc1"
    assert resources[1].filename == "Security.pdf"
    assert resources[1].content_bytes == b"%PDF-mock-bytes"


async def test_notion_connector_pages_and_markdown_blocks() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/search":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": "page-1",
                            "url": "https://www.notion.so/page-1",
                            "last_edited_time": "2026-12-18T10:00:00Z",
                            "properties": {
                                "Name": {"type": "title", "title": [{"plain_text": "Onboarding"}]}
                            },
                        }
                    ],
                    "has_more": False,
                },
            )
        if request.url.path == "/v1/blocks/page-1/children":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": "b1",
                            "type": "heading_2",
                            "heading_2": {"rich_text": [{"plain_text": "Day One"}]},
                        },
                        {
                            "id": "b2",
                            "type": "bulleted_list_item",
                            "bulleted_list_item": {"rich_text": [{"plain_text": "Setup VPN"}]},
                        },
                    ],
                    "has_more": False,
                },
            )
        return httpx.Response(404)

    connector = NotionConnector(
        api_base_url="https://mock.notion.local/v1",
        transport=httpx.MockTransport(handler),
    )
    resources = await connector.fetch_resources({"token": "secret_notion"})
    assert len(resources) == 1
    text = resources[0].content_bytes.decode("utf-8")
    assert "# Onboarding" in text
    assert "## Day One" in text
    assert "- Setup VPN" in text
    assert resources[0].external_id == "notion:page-1"


async def test_slack_connector_channels_threads_and_error_handling() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/conversations.list":
            if request.headers.get("Authorization") == "Bearer bad-token":
                return httpx.Response(200, json={"ok": False, "error": "invalid_auth"})
            return httpx.Response(
                200,
                json={"ok": True, "channels": [{"id": "C100", "name": "engineering"}]},
            )
        if request.url.path == "/api/conversations.history":
            return httpx.Response(
                200,
                json={
                    "ok": True,
                    "messages": [
                        {
                            "user": "U1",
                            "text": "Deploy checklist updated.",
                            "ts": "1734500000.000100",
                            "reply_count": 1,
                        }
                    ],
                },
            )
        if request.url.path == "/api/conversations.replies":
            return httpx.Response(
                200,
                json={
                    "ok": True,
                    "messages": [
                        {"user": "U1", "text": "Deploy checklist updated."},
                        {"user": "U2", "text": "Confirmed rollback step."},
                    ],
                },
            )
        return httpx.Response(404)

    connector = SlackConnector(
        api_base_url="https://mock.slack.local/api",
        transport=httpx.MockTransport(handler),
    )
    resources = await connector.fetch_resources({"token": "xoxb-valid", "channel_ids": ["C100"]})
    assert len(resources) == 1
    content = resources[0].content_bytes.decode("utf-8")
    assert "# Slack Channel: #engineering" in content
    assert "Deploy checklist updated." in content
    assert "Confirmed rollback step." in content

    with pytest.raises(ExternalServiceException):
        await connector.fetch_resources({"token": "bad-token"})


async def test_incremental_sync_skips_unchanged_and_replaces_updated(db_session: Session) -> None:
    org = Organization(name="Sync Org", slug=f"sync-{uuid.uuid4().hex[:6]}")
    db_session.add(org)
    db_session.flush()
    user = User(organization_id=org.id, email="u@sync.example", full_name="U", hashed_password="h")
    kb = KnowledgeBase(organization_id=org.id, name="Sync KB")
    db_session.add_all([user, kb])
    db_session.commit()

    class StubConnector(ExternalConnectorInterface):
        connector_type = "stub"
        display_name = "Stub"
        description = "Stub"

        def __init__(self) -> None:
            self.payload = b"Version 1"

        async def fetch_resources(self, config: dict) -> list[SyncedResource]:
            return [
                SyncedResource(
                    filename="doc.md",
                    title="Doc",
                    content_bytes=self.payload,
                    content_type="text/markdown",
                    source_url="https://example.com/doc",
                    external_id="stub:doc1",
                )
            ]

    stub = StubConnector()
    registry = ConnectorRegistry()
    registry.register(stub)
    storage = _MemoryStorage()
    doc_service = DocumentService(
        db=db_session,
        storage=storage,
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
        ),
        task_dispatcher=lambda _org, _doc: "task-1",
    )
    sync_service = ConnectorSyncService(registry=registry, document_service=doc_service)
    tenant = TenantContext(user_id=user.id, organization_id=org.id, role="admin")

    # 1. First sync ingests 1 document
    s1 = await sync_service.sync_to_knowledge_base_with_stats(tenant, kb.id, "stub", {})
    assert (s1.items_fetched, s1.items_synced, s1.items_skipped) == (1, 1, 0)

    # 2. Second sync with unchanged bytes skips upload completely
    s2 = await sync_service.sync_to_knowledge_base_with_stats(tenant, kb.id, "stub", {})
    assert (s2.items_fetched, s2.items_synced, s2.items_skipped) == (1, 0, 1)

    # 3. Updating source content replaces stale object and queues re-indexing
    stub.payload = b"Version 2 updated content"
    s3 = await sync_service.sync_to_knowledge_base_with_stats(tenant, kb.id, "stub", {})
    assert (s3.items_fetched, s3.items_synced, s3.items_skipped) == (1, 1, 0)
    assert len(storage.objects) == 1
    assert s3.documents[0].document_id != s1.documents[0].document_id
