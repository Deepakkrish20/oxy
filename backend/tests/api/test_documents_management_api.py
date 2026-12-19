"""API tests for Category 3: batch upload, deduplication, chunks, reindex, update & download."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_document_service, get_storage_service
from app.core.security import create_access_token
from app.db.models import KnowledgeBase, Organization, User
from app.main import app
from app.services.documents import DocumentIngestionRunner, DocumentService
from app.services.documents.storage import ObjectStorageInterface


class MemoryStorage(ObjectStorageInterface):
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
        return {"status": "healthy", "bucket": "memory"}


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


def _seed_docs_fixtures(db_session: Session) -> dict[str, object]:
    org_a = Organization(name="DocMgmt Alpha", slug=f"dm-a-{uuid.uuid4().hex[:6]}")
    org_b = Organization(name="DocMgmt Beta", slug=f"dm-b-{uuid.uuid4().hex[:6]}")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email="alpha@docmgmt.example",
        full_name="Alpha",
        hashed_password="h",
    )
    user_b = User(
        organization_id=org_b.id,
        email="beta@docmgmt.example",
        full_name="Beta",
        hashed_password="h",
    )
    kb1 = KnowledgeBase(organization_id=org_a.id, name="Primary KB")
    kb2 = KnowledgeBase(organization_id=org_a.id, name="Archive KB")
    db_session.add_all([user_a, user_b, kb1, kb2])
    db_session.commit()
    return {"org_a": org_a, "user_a": user_a, "user_b": user_b, "kb1": kb1, "kb2": kb2}


async def test_document_deduplicate_batch_chunks_update_download_and_reindex(
    db_session: Session,
) -> None:
    fixtures = _seed_docs_fixtures(db_session)
    org_a: Organization = fixtures["org_a"]  # type: ignore[assignment]
    user_a: User = fixtures["user_a"]  # type: ignore[assignment]
    user_b: User = fixtures["user_b"]  # type: ignore[assignment]
    kb1: KnowledgeBase = fixtures["kb1"]  # type: ignore[assignment]
    kb2: KnowledgeBase = fixtures["kb2"]  # type: ignore[assignment]

    storage = MemoryStorage()
    dispatched: list[uuid.UUID] = []

    def _service_factory() -> DocumentService:
        return DocumentService(
            db=db_session,
            storage=storage,
            task_dispatcher=lambda _org_id, doc_id: dispatched.append(doc_id) or f"task-{doc_id}",
        )

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_storage_service] = lambda: storage
    app.dependency_overrides[get_document_service] = _service_factory
    try:
        client = TestClient(app)
        headers_a = _auth_header(user_a)
        headers_b = _auth_header(user_b)

        sample_text = b"Remote work stipend allows 500 USD per year for home office setup."

        # 1. Single upload with deduplication metadata
        u1 = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"knowledge_base_id": str(kb1.id), "deduplicate": "true"},
            files={"file": ("policy.txt", sample_text, "text/plain")},
        )
        assert u1.status_code == 200
        d1 = u1.json()["data"]
        assert d1["deduplicated"] is False
        assert d1["file_size_bytes"] == len(sample_text)
        assert len(d1["content_sha256"]) == 64

        # Identical content uploaded with deduplicate=true reuses existing record
        u2 = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"knowledge_base_id": str(kb1.id), "deduplicate": "true"},
            files={"file": ("policy_copy.txt", sample_text, "text/plain")},
        )
        assert u2.status_code == 200
        assert u2.json()["data"]["deduplicated"] is True
        assert u2.json()["data"]["document_id"] == d1["document_id"]

        # 2. Batch upload mixing valid file + unsupported extension
        batch = client.post(
            "/api/v1/documents/upload-batch",
            headers=headers_a,
            data={"knowledge_base_id": str(kb1.id)},
            files=[
                ("files", ("notes.md", b"# Engineering Notes\nRunbooks inside.", "text/markdown")),
                ("files", ("bad.exe", b"MZ...", "application/octet-stream")),
            ],
        )
        assert batch.status_code == 200
        batch_data = batch.json()["data"]
        assert batch_data["total_files"] == 2
        assert batch_data["succeeded"] == 1
        assert batch_data["failed"] == 1

        # 3. Run ingestion runner & verify chunk_count + chunk inspection
        doc_uuid = uuid.UUID(d1["document_id"])
        runner = DocumentIngestionRunner(db=db_session, storage=storage)
        count = await runner.process_document(org_a.id, doc_uuid)
        assert count >= 1

        chunks_resp = client.get(
            f"/api/v1/documents/{doc_uuid}/chunks",
            headers=headers_a,
        )
        assert chunks_resp.status_code == 200
        assert chunks_resp.json()["data"]["total"] == count
        assert "500 USD" in chunks_resp.json()["data"]["items"][0]["content"]

        # Cross-tenant isolation prevents B from reading chunks, downloading, or reindexing
        r_chunks_b = client.get(f"/api/v1/documents/{doc_uuid}/chunks", headers=headers_b)
        assert r_chunks_b.status_code == 404
        r_dl_b = client.get(f"/api/v1/documents/{doc_uuid}/download", headers=headers_b)
        assert r_dl_b.status_code == 404
        r_reindex_b = client.post(f"/api/v1/documents/{doc_uuid}/reindex", headers=headers_b)
        assert r_reindex_b.status_code == 404

        # 4. Download original raw bytes
        dl_resp = client.get(f"/api/v1/documents/{doc_uuid}/download", headers=headers_a)
        assert dl_resp.status_code == 200
        assert dl_resp.content == sample_text
        assert "policy.txt" in dl_resp.headers["content-disposition"]

        # 5. Rename and move document (and its chunks) to kb2
        patch_resp = client.patch(
            f"/api/v1/documents/{doc_uuid}",
            headers=headers_a,
            json={"title": "Stipend Policy v2", "knowledge_base_id": str(kb2.id)},
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["data"]["title"] == "Stipend Policy v2"
        assert patch_resp.json()["data"]["knowledge_base_id"] == str(kb2.id)
        assert patch_resp.json()["data"]["chunk_count"] == count

        # Filter listing by KB2 + search q + status
        filtered = client.get(
            f"/api/v1/documents?knowledge_base_id={kb2.id}&status=indexed&q=Stipend",
            headers=headers_a,
        )
        assert filtered.status_code == 200
        assert filtered.json()["data"]["total"] == 1

        # 6. Reindex clears chunks and resets status to pending
        dispatched_before = len(dispatched)
        reindex_resp = client.post(f"/api/v1/documents/{doc_uuid}/reindex", headers=headers_a)
        assert reindex_resp.status_code == 200
        assert reindex_resp.json()["data"]["status"] == "pending"
        assert len(dispatched) == dispatched_before + 1

        chunks_after_reindex = client.get(f"/api/v1/documents/{doc_uuid}/chunks", headers=headers_a)
        assert chunks_after_reindex.json()["data"]["total"] == 0
    finally:
        app.dependency_overrides.clear()
