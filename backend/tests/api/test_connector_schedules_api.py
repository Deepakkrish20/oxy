"""API tests for saved connector schedules, encrypted secrets, manual runs, and Beat due queries."""

import uuid
from datetime import UTC, datetime, timedelta

import httpx
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import (
    get_connector_management_service,
    get_db_session,
)
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import KnowledgeBase, Organization, User
from app.db.repositories.connector import ConnectorConfigRepository
from app.main import app
from app.services.connectors import (
    ConnectorManagementService,
    ConnectorRegistry,
    ConnectorSyncService,
    NotionConnector,
)
from app.services.documents.service import DocumentService
from app.services.documents.storage import ObjectStorageInterface


class _MemStorage(ObjectStorageInterface):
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


def _auth_header(user: User, allowed_kb_ids: list[uuid.UUID] | None = None) -> dict[str, str]:
    claims: dict[str, object] = {"org_id": str(user.organization_id), "role": "admin"}
    if allowed_kb_ids is not None:
        claims["allowed_kb_ids"] = [str(k) for k in allowed_kb_ids]
    token = create_access_token(subject=str(user.id), claims=claims)
    return {"Authorization": f"Bearer {token}"}


def test_connector_config_endpoints_require_auth() -> None:
    client = TestClient(app)
    cfg_id = uuid.uuid4()
    assert client.get("/api/v1/connectors/configs").status_code == 401
    assert (
        client.post(
            "/api/v1/connectors/configs",
            json={
                "knowledge_base_id": str(uuid.uuid4()),
                "connector_type": "notion",
                "name": "N",
            },
        ).status_code
        == 401
    )
    assert client.post(f"/api/v1/connectors/configs/{cfg_id}/sync").status_code == 401
    assert client.get(f"/api/v1/connectors/configs/{cfg_id}/runs").status_code == 401


async def test_connector_schedule_crud_encryption_sync_and_due_dispatch(
    db_session: Session,
) -> None:
    org_a = Organization(name="Alpha", slug=f"a-{uuid.uuid4().hex[:6]}")
    org_b = Organization(name="Beta", slug=f"b-{uuid.uuid4().hex[:6]}")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id, email="a@alpha.example", full_name="Alice", hashed_password="h"
    )
    user_b = User(
        organization_id=org_b.id, email="b@beta.example", full_name="Bob", hashed_password="h"
    )
    kb_a = KnowledgeBase(organization_id=org_a.id, name="Alpha Wiki")
    kb_b = KnowledgeBase(organization_id=org_b.id, name="Beta Wiki")
    db_session.add_all([user_a, user_b, kb_a, kb_b])
    db_session.commit()

    def notion_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/search":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": "n-page-1",
                            "properties": {
                                "Name": {"type": "title", "title": [{"plain_text": "Security"}]}
                            },
                        }
                    ],
                    "has_more": False,
                },
            )
        if request.url.path == "/v1/blocks/n-page-1/children":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": "blk1",
                            "type": "paragraph",
                            "paragraph": {"rich_text": [{"plain_text": "Use MFA everywhere."}]},
                        }
                    ],
                    "has_more": False,
                },
            )
        return httpx.Response(404)

    registry = ConnectorRegistry()
    registry.register(
        NotionConnector(
            api_base_url="https://mock.notion.local/v1",
            transport=httpx.MockTransport(notion_handler),
        )
    )
    storage = _MemStorage()
    settings = Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
    )
    doc_service = DocumentService(
        db=db_session,
        storage=storage,
        settings=settings,
        task_dispatcher=lambda _org, _doc: "sync-task-1",
    )
    sync_service = ConnectorSyncService(registry=registry, document_service=doc_service)
    mgmt_service = ConnectorManagementService(
        db=db_session,
        registry=registry,
        sync_service=sync_service,
        settings=settings,
    )

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_connector_management_service] = lambda: mgmt_service
    try:
        client = TestClient(app)
        headers_a = _auth_header(user_a)
        headers_b = _auth_header(user_b)

        # Cannot create connector pointing to another org's KB
        cross_kb = client.post(
            "/api/v1/connectors/configs",
            headers=headers_a,
            json={
                "knowledge_base_id": str(kb_b.id),
                "connector_type": "notion",
                "name": "Cross Org",
                "credentials": {"token": "secret_123"},
            },
        )
        assert cross_kb.status_code == 404

        # Create scheduled Notion connector (secrets inside config are scrubbed & encrypted)
        created = client.post(
            "/api/v1/connectors/configs",
            headers=headers_a,
            json={
                "knowledge_base_id": str(kb_a.id),
                "connector_type": "notion",
                "name": "Notion Engineering Sync",
                "config": {"max_pages": 10, "token": "secret_notion_abc"},
                "sync_interval_minutes": 30,
                "is_enabled": True,
            },
        )
        assert created.status_code == 200
        cfg_data = created.json()["data"]
        cfg_id = cfg_data["id"]
        assert cfg_data["has_credentials"] is True
        assert "token" not in cfg_data["config"]
        assert "secret_notion_abc" not in created.text

        # Cross-tenant isolation: Org B gets 404
        assert (
            client.get(f"/api/v1/connectors/configs/{cfg_id}", headers=headers_b).status_code
            == 404
        )

        # Manual sync #1 syncs 1 document
        run1 = client.post(f"/api/v1/connectors/configs/{cfg_id}/sync", headers=headers_a)
        assert run1.status_code == 200
        assert run1.json()["data"]["items_fetched"] == 1
        assert run1.json()["data"]["items_synced"] == 1
        assert run1.json()["data"]["items_skipped"] == 0

        # Manual sync #2 with unchanged content skips it (items_skipped=1)
        run2 = client.post(f"/api/v1/connectors/configs/{cfg_id}/sync", headers=headers_a)
        assert run2.status_code == 200
        assert run2.json()["data"]["items_synced"] == 0
        assert run2.json()["data"]["items_skipped"] == 1

        # Audit run log records both runs
        runs_resp = client.get(f"/api/v1/connectors/configs/{cfg_id}/runs", headers=headers_a)
        assert runs_resp.status_code == 200
        assert runs_resp.json()["data"]["total"] == 2

        # Due-schedule repository check for Celery Beat
        repo = ConnectorConfigRepository(db_session)
        due_now = repo.list_due_scheduled(datetime.now(UTC))
        assert due_now == []
        due_future = repo.list_due_scheduled(datetime.now(UTC) + timedelta(minutes=35))
        assert len(due_future) == 1
        assert due_future[0].id == uuid.UUID(cfg_id)

        # Pause schedule via PATCH and verify excluded from due list
        paused = client.patch(
            f"/api/v1/connectors/configs/{cfg_id}",
            headers=headers_a,
            json={"is_enabled": False},
        )
        assert paused.status_code == 200
        assert repo.list_due_scheduled(datetime.now(UTC) + timedelta(minutes=35)) == []

        # Delete cleanly
        assert (
            client.delete(f"/api/v1/connectors/configs/{cfg_id}", headers=headers_a).status_code
            == 200
        )
    finally:
        app.dependency_overrides.clear()
