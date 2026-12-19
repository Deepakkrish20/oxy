"""API tests for Knowledge Base CRUD, tenant isolation, document counts, and cascade cleanup."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_document_service, get_storage_service
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Document, Organization, User
from app.main import app
from app.services.documents import DocumentService
from app.services.documents.storage import ObjectStorageInterface


class TrackingObjectStorage(ObjectStorageInterface):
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
    claims: dict[str, object] = {"org_id": str(user.organization_id), "role": "member"}
    if allowed_kb_ids is not None:
        claims["allowed_kb_ids"] = [str(k) for k in allowed_kb_ids]
    token = create_access_token(subject=str(user.id), claims=claims)
    return {"Authorization": f"Bearer {token}"}


def test_knowledge_base_endpoints_require_auth() -> None:
    client = TestClient(app)
    kb_id = uuid.uuid4()
    assert client.post("/api/v1/knowledge-bases", json={"name": "Engineering"}).status_code == 401
    assert client.get("/api/v1/knowledge-bases").status_code == 401
    assert client.get(f"/api/v1/knowledge-bases/{kb_id}").status_code == 401
    assert (
        client.patch(f"/api/v1/knowledge-bases/{kb_id}", json={"name": "Updated"}).status_code
        == 401
    )
    assert client.delete(f"/api/v1/knowledge-bases/{kb_id}").status_code == 401


def test_knowledge_base_crud_tenant_isolation_and_cascade_cleanup(db_session: Session) -> None:
    org_a = Organization(name="KB Org A", slug=f"kb-a-{uuid.uuid4().hex[:6]}")
    org_b = Organization(name="KB Org B", slug=f"kb-b-{uuid.uuid4().hex[:6]}")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email="alice@kba.example",
        full_name="Alice",
        hashed_password="h",
    )
    user_b = User(
        organization_id=org_b.id,
        email="bob@kbb.example",
        full_name="Bob",
        hashed_password="h",
    )
    db_session.add_all([user_a, user_b])
    db_session.commit()

    fake_storage = TrackingObjectStorage()
    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_storage_service] = lambda: fake_storage
    app.dependency_overrides[get_document_service] = lambda: DocumentService(
        db=db_session,
        storage=fake_storage,
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
        ),
        task_dispatcher=lambda _o, _d: "noop-task",
    )

    try:
        client = TestClient(app)
        headers_a = _auth_header(user_a)
        headers_b = _auth_header(user_b)

        # 1. Create two knowledge bases in Org A
        r_create = client.post(
            "/api/v1/knowledge-bases",
            headers=headers_a,
            json={"name": "Engineering Docs", "description": "Architecture & runbooks"},
        )
        assert r_create.status_code == 200
        kb1 = r_create.json()["data"]
        kb1_id = kb1["id"]
        assert kb1["document_count"] == 0

        r_create2 = client.post(
            "/api/v1/knowledge-bases",
            headers=headers_a,
            json={"name": "HR Handbook"},
        )
        assert r_create2.status_code == 200
        kb2_id = r_create2.json()["data"]["id"]

        # Duplicate name conflict (case-insensitive) -> 409 Conflict
        dup = client.post(
            "/api/v1/knowledge-bases",
            headers=headers_a,
            json={"name": "engineering docs"},
        )
        assert dup.status_code == 409
        assert dup.json()["error"]["code"] == "CONFLICT"

        # 2. Upload document into kb1 -> document_count increments to 1
        up = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"knowledge_base_id": kb1_id},
            files={"file": ("runbook.md", b"# Runbook\nRestart cleanly.", "text/markdown")},
        )
        assert up.status_code == 200
        storage_key = up.json()["data"]["storage_key"]
        assert storage_key in fake_storage.objects

        detail = client.get(f"/api/v1/knowledge-bases/{kb1_id}", headers=headers_a)
        assert detail.status_code == 200
        assert detail.json()["data"]["document_count"] == 1

        # 3. List respects pagination and allowed_knowledge_base_ids scoping
        listed = client.get("/api/v1/knowledge-bases?limit=10&offset=0", headers=headers_a)
        assert listed.status_code == 200
        assert listed.json()["data"]["total"] == 2

        scoped_headers = _auth_header(user_a, allowed_kb_ids=[uuid.UUID(kb2_id)])
        scoped_list = client.get("/api/v1/knowledge-bases", headers=scoped_headers)
        assert scoped_list.json()["data"]["total"] == 1
        assert scoped_list.json()["data"]["items"][0]["id"] == kb2_id
        assert (
            client.get(f"/api/v1/knowledge-bases/{kb1_id}", headers=scoped_headers).status_code
            == 404
        )

        # 4. Update KB via PATCH
        patch = client.patch(
            f"/api/v1/knowledge-bases/{kb1_id}",
            headers=headers_a,
            json={"name": "Platform Engineering", "description": "Updated docs"},
        )
        assert patch.status_code == 200
        assert patch.json()["data"]["name"] == "Platform Engineering"
        assert patch.json()["data"]["description"] == "Updated docs"

        # Empty PATCH rejected -> 400
        empty_patch = client.patch(
            f"/api/v1/knowledge-bases/{kb1_id}",
            headers=headers_a,
            json={},
        )
        assert empty_patch.status_code == 400

        # 5. Cross-tenant Org B cannot see, update, or delete Org A's KB
        assert client.get("/api/v1/knowledge-bases", headers=headers_b).json()["data"]["total"] == 0
        assert client.get(f"/api/v1/knowledge-bases/{kb1_id}", headers=headers_b).status_code == 404
        assert (
            client.patch(
                f"/api/v1/knowledge-bases/{kb1_id}", headers=headers_b, json={"name": "Hijack"}
            ).status_code
            == 404
        )
        assert (
            client.delete(f"/api/v1/knowledge-bases/{kb1_id}", headers=headers_b).status_code == 404
        )

        # 6. Deleting KB cascades DB documents and removes MinIO object
        del_resp = client.delete(f"/api/v1/knowledge-bases/{kb1_id}", headers=headers_a)
        assert del_resp.status_code == 200
        assert storage_key not in fake_storage.objects
        assert (
            db_session.query(Document)
            .filter(Document.knowledge_base_id == uuid.UUID(kb1_id))
            .count()
            == 0
        )
    finally:
        app.dependency_overrides.clear()
