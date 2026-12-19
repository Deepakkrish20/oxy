"""Unit and integration tests for external Web URL and GitHub connectors + sync pipeline."""

import base64
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_connector_sync_service, get_db_session
from app.core.config import Settings
from app.core.exceptions import BadRequestException
from app.core.security import create_access_token
from app.db.models import KnowledgeBase, Organization, User
from app.main import app
from app.services.connectors import (
    ConnectorRegistry,
    ConnectorSyncService,
    GitHubConnector,
    WebURLConnector,
)
from app.services.documents import DocumentIngestionRunner, DocumentService
from app.services.documents.storage import ObjectStorageInterface


class MockConnectorStorage(ObjectStorageInterface):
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


async def test_web_url_connector_extracts_html_and_blocks_private_urls() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        html = (
            "<html><head><style>.x{}</style><script>alert(1)</script></head>"
            "<body><h1>Enterprise AI Guide</h1><p>Use pgvector for RAG.</p></body></html>"
        )
        return httpx.Response(200, text=html, headers={"content-type": "text/html; charset=utf-8"})

    connector = WebURLConnector(transport=httpx.MockTransport(handler))
    resources = await connector.fetch_resources({"url": "https://docs.example.com/guide"})
    assert len(resources) == 1
    text = resources[0].content_bytes.decode("utf-8")
    assert "Enterprise AI Guide" in text
    assert "Use pgvector for RAG." in text
    assert "alert(1)" not in text

    with pytest.raises(BadRequestException):
        await connector.fetch_resources({"url": "http://127.0.0.1:8000/secret"})

    with pytest.raises(BadRequestException):
        await connector.fetch_resources({"url": "file:///etc/passwd"})


async def test_github_connector_fetches_supported_docs() -> None:
    encoded_readme = base64.b64encode(b"# Project Docs\nRAG pipeline documentation.").decode()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=[
                {
                    "type": "file",
                    "name": "README.md",
                    "path": "docs/README.md",
                    "encoding": "base64",
                    "content": encoded_readme,
                    "html_url": "https://github.com/org/repo/blob/main/docs/README.md",
                },
                {
                    "type": "file",
                    "name": "logo.png",
                    "path": "docs/logo.png",
                    "encoding": "base64",
                    "content": "AAAA",
                },
            ],
        )

    connector = GitHubConnector(transport=httpx.MockTransport(handler))
    resources = await connector.fetch_resources({"owner": "org", "repo": "repo", "path": "docs"})
    assert len(resources) == 1
    assert resources[0].filename == "README.md"
    assert b"RAG pipeline documentation." in resources[0].content_bytes


async def test_connector_sync_api_feeds_minio_and_ingestion_runner(db_session: Session) -> None:
    org = Organization(name="Connector Org", slug=f"conn-{uuid.uuid4().hex[:6]}")
    db_session.add(org)
    db_session.flush()
    user = User(
        organization_id=org.id,
        email="sync@conn.example",
        full_name="Sync User",
        hashed_password="h",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Synced Docs")
    db_session.add_all([user, kb])
    db_session.commit()

    def web_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            text="<html><body><p>Synced handbook content for RAG search.</p></body></html>",
            headers={"content-type": "text/html"},
        )

    fake_storage = MockConnectorStorage()
    registry = ConnectorRegistry()
    registry.register(WebURLConnector(transport=httpx.MockTransport(web_handler)))
    doc_service = DocumentService(
        db=db_session,
        storage=fake_storage,
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
        ),
        task_dispatcher=lambda _o, _d: "sync-task-1",
    )
    sync_service = ConnectorSyncService(registry=registry, document_service=doc_service)

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_connector_sync_service] = lambda: sync_service
    try:
        client = TestClient(app)
        token = create_access_token(subject=str(user.id), claims={"org_id": str(org.id)})
        headers = {"Authorization": f"Bearer {token}"}

        types_resp = client.get("/api/v1/connectors/types")
        assert types_resp.status_code == 200
        assert types_resp.json()["data"][0]["connector_type"] == "web_url"

        sync_resp = client.post(
            "/api/v1/connectors/sync",
            headers=headers,
            json={
                "knowledge_base_id": str(kb.id),
                "connector_type": "web_url",
                "config": {"url": "https://docs.example.com/handbook"},
            },
        )
        assert sync_resp.status_code == 200
        data = sync_resp.json()["data"]
        assert data["synced_count"] == 1
        doc_id = uuid.UUID(data["documents"][0]["document_id"])

        # Run ingestion runner on synced document
        runner = DocumentIngestionRunner(db=db_session, storage=fake_storage)
        chunk_count = await runner.process_document(org.id, doc_id)
        assert chunk_count == 1
    finally:
        app.dependency_overrides.clear()
