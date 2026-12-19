"""API and integration tests for document upload, MinIO storage, Celery runner, and RAG Q&A."""

import json
import os
import uuid

import httpx
import pymupdf
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.api.dependencies import (
    get_db_session,
    get_document_service,
    get_llm_gateway,
    get_storage_service,
)
from app.core.config import Settings
from app.core.exceptions import BadRequestException
from app.core.security import create_access_token
from app.db.models import Document, DocumentChunk, KnowledgeBase, Organization, User
from app.main import app
from app.services.documents import DocumentIngestionRunner, DocumentService, MinIOStorageService
from app.services.documents.storage import ObjectStorageInterface
from app.services.llm import LLMGateway, OllamaLLMProvider


class InMemoryObjectStorage(ObjectStorageInterface):
    """Thread-safe in-memory object store for fast offline upload/delete API tests."""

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
        return {"status": "healthy", "bucket": "in-memory"}


def _make_pdf(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    raw = doc.tobytes()
    doc.close()
    return raw


def _auth_headers(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


def _mock_llm_gateway() -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        prompt = payload["messages"][-1]["content"]
        return httpx.Response(
            200,
            json={
                "message": {"content": f"Grounded answer ({len(prompt)} chars) [Source 1]."},
                "prompt_eval_count": 20,
                "eval_count": 10,
            },
        )

    settings = Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
        OPTIONAL_AI_PROVIDER="ollama",
    )
    gw = LLMGateway(settings=settings)
    gw.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))
    return gw


def _seed_orgs_and_kbs(db_session: Session) -> dict[str, object]:
    org_a = Organization(name="Doc Org A", slug=f"doc-a-{uuid.uuid4().hex[:8]}")
    org_b = Organization(name="Doc Org B", slug=f"doc-b-{uuid.uuid4().hex[:8]}")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email=f"a-{uuid.uuid4().hex[:6]}@doc.example",
        full_name="Alice",
        hashed_password="h",
    )
    user_b = User(
        organization_id=org_b.id,
        email=f"b-{uuid.uuid4().hex[:6]}@doc.example",
        full_name="Bob",
        hashed_password="h",
    )
    kb_a = KnowledgeBase(organization_id=org_a.id, name="Policies")
    kb_b = KnowledgeBase(organization_id=org_b.id, name="Beta Docs")
    db_session.add_all([user_a, user_b, kb_a, kb_b])
    db_session.commit()
    return {
        "org_a": org_a,
        "org_b": org_b,
        "user_a": user_a,
        "user_b": user_b,
        "kb_a": kb_a,
        "kb_b": kb_b,
    }


def test_document_endpoints_require_auth() -> None:
    client = TestClient(app)
    doc_id = uuid.uuid4()
    assert client.get("/api/v1/documents").status_code == 401
    assert client.get(f"/api/v1/documents/{doc_id}").status_code == 401
    assert client.delete(f"/api/v1/documents/{doc_id}").status_code == 401
    assert (
        client.post(
            "/api/v1/documents/upload",
            data={"knowledge_base_id": str(uuid.uuid4())},
            files={"file": ("test.txt", b"hello", "text/plain")},
        ).status_code
        == 401
    )


async def test_document_upload_ingestion_rag_qa_and_delete_lifecycle(
    db_session: Session,
) -> None:
    seeded = _seed_orgs_and_kbs(db_session)
    org_a: Organization = seeded["org_a"]  # type: ignore[assignment]
    user_a: User = seeded["user_a"]  # type: ignore[assignment]
    user_b: User = seeded["user_b"]  # type: ignore[assignment]
    kb_a: KnowledgeBase = seeded["kb_a"]  # type: ignore[assignment]
    kb_b: KnowledgeBase = seeded["kb_b"]  # type: ignore[assignment]

    fake_storage = InMemoryObjectStorage()
    dispatched_jobs: list[tuple[uuid.UUID, uuid.UUID]] = []

    def fake_dispatcher(org_id: uuid.UUID, doc_id: uuid.UUID) -> str:
        dispatched_jobs.append((org_id, doc_id))
        return "celery-task-001"

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_storage_service] = lambda: fake_storage
    app.dependency_overrides[get_llm_gateway] = _mock_llm_gateway
    app.dependency_overrides[get_document_service] = lambda: DocumentService(
        db=db_session,
        storage=fake_storage,
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
            MAX_UPLOAD_SIZE_BYTES=1024 * 1024,
        ),
        task_dispatcher=fake_dispatcher,
    )

    try:
        client = TestClient(app)
        headers_a = _auth_headers(user_a)
        headers_b = _auth_headers(user_b)

        # 1. Reject unsupported file format & cross-tenant KB upload
        bad_ext = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"knowledge_base_id": str(kb_a.id)},
            files={"file": ("script.exe", b"mz", "application/octet-stream")},
        )
        assert bad_ext.status_code == 400

        cross_kb = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"knowledge_base_id": str(kb_b.id)},
            files={"file": ("guide.txt", b"hello", "text/plain")},
        )
        assert cross_kb.status_code == 404

        # 2. Valid PDF upload stores bytes, creates pending Document, and dispatches Celery task
        pdf_bytes = _make_pdf("All employees get 24 days of annual paid vacation leave.")
        up_resp = client.post(
            "/api/v1/documents/upload",
            headers=headers_a,
            data={"knowledge_base_id": str(kb_a.id), "title": "Leave Handbook"},
            files={"file": ("leave_handbook.pdf", pdf_bytes, "application/pdf")},
        )
        assert up_resp.status_code == 200
        up_data = up_resp.json()["data"]
        doc_id = uuid.UUID(up_data["document_id"])
        assert up_data["status"] == "pending"
        assert up_data["task_id"] == "celery-task-001"
        assert up_data["storage_key"] in fake_storage.objects
        assert dispatched_jobs == [(org_a.id, doc_id)]

        # 3. Run ingestion runner (simulating Celery worker) -> status becomes 'indexed'
        runner = DocumentIngestionRunner(db=db_session, storage=fake_storage)
        chunk_count = await runner.process_document(org_a.id, doc_id)
        assert chunk_count >= 1

        detail = client.get(f"/api/v1/documents/{doc_id}", headers=headers_a)
        assert detail.status_code == 200
        assert detail.json()["data"]["status"] == "indexed"

        # 4. End-to-end Q&A retrieves chunk from uploaded PDF with citation
        chat_resp = client.post(
            "/api/v1/chat/completions",
            headers=headers_a,
            json={
                "knowledge_base_ids": [str(kb_a.id)],
                "message": "How many days of annual paid vacation leave?",
            },
        )
        assert chat_resp.status_code == 200
        chat_data = chat_resp.json()["data"]
        assert chat_data["grounded"] is True
        assert chat_data["citations"][0]["document_id"] == str(doc_id)

        # 5. Cross-tenant user cannot list, view, or delete Org A's document
        assert client.get("/api/v1/documents", headers=headers_b).json()["data"]["total"] == 0
        assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 404
        assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 404

        # 6. Owner deletes document -> DB record, chunks, and MinIO object removed
        del_resp = client.delete(f"/api/v1/documents/{doc_id}", headers=headers_a)
        assert del_resp.status_code == 200
        assert up_data["storage_key"] not in fake_storage.objects
        assert (
            db_session.query(DocumentChunk).filter(DocumentChunk.document_id == doc_id).count() == 0
        )
        assert client.get(f"/api/v1/documents/{doc_id}", headers=headers_a).status_code == 404
    finally:
        app.dependency_overrides.clear()


async def test_ingestion_runner_marks_failed_on_corrupt_file(db_session: Session) -> None:
    seeded = _seed_orgs_and_kbs(db_session)
    org_a: Organization = seeded["org_a"]  # type: ignore[assignment]
    kb_a: KnowledgeBase = seeded["kb_a"]  # type: ignore[assignment]

    fake_storage = InMemoryObjectStorage()
    key = f"{org_a.id}/{kb_a.id}/{uuid.uuid4()}/broken.pdf"
    fake_storage.upload_bytes(key, b"corrupt-pdf-bytes", "application/pdf")

    doc = Document(
        organization_id=org_a.id,
        knowledge_base_id=kb_a.id,
        title="broken.pdf",
        storage_key=key,
        content_type="application/pdf",
        status="pending",
    )
    db_session.add(doc)
    db_session.commit()

    runner = DocumentIngestionRunner(db=db_session, storage=fake_storage)
    with pytest.raises(BadRequestException):
        await runner.process_document(org_a.id, doc.id)

    db_session.refresh(doc)
    assert doc.status == "failed"


@pytest.mark.skipif(
    os.getenv("RUN_PGVECTOR_TESTS") != "1",
    reason="Set RUN_PGVECTOR_TESTS=1 to run against live PostgreSQL + MinIO.",
)
async def test_documents_live_minio_and_postgresql_e2e() -> None:
    pg_url = os.getenv(
        "PGVECTOR_TEST_DATABASE_URL",
        "postgresql+psycopg://enterprise_ai:replace-with-local-db-password@localhost:5433/enterprise_ai_db",
    )
    settings = Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL=pg_url,
        MINIO_ENDPOINT=os.getenv("LIVE_MINIO_ENDPOINT", "localhost:9000"),
        MINIO_ACCESS_KEY=os.getenv("LIVE_MINIO_ACCESS_KEY", "replace-with-minio-access-key"),
        MINIO_SECRET_KEY=os.getenv("LIVE_MINIO_SECRET_KEY", "replace-with-minio-secret-key"),
        MINIO_BUCKET=os.getenv("LIVE_MINIO_BUCKET", "enterprise-documents"),
        MINIO_USE_SSL=False,
    )
    engine = create_engine(pg_url)
    PgSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = PgSession()
    storage = MinIOStorageService(settings=settings)
    storage_key_to_clean: str | None = None

    try:
        org = Organization(name="Live MinIO Org", slug=f"live-doc-{uuid.uuid4().hex[:8]}")
        session.add(org)
        session.flush()
        user = User(
            organization_id=org.id,
            email=f"live-{uuid.uuid4().hex[:6]}@doc.example",
            full_name="Live Tester",
            hashed_password="h",
        )
        kb = KnowledgeBase(organization_id=org.id, name="Live KB")
        session.add_all([user, kb])
        session.commit()

        doc_service = DocumentService(
            db=session,
            storage=storage,
            settings=settings,
            task_dispatcher=lambda _o, _d: "live-noop",
        )
        from app.api.dependencies.context import TenantContext

        tenant = TenantContext(user_id=user.id, organization_id=org.id)
        uploaded = doc_service.upload_document(
            tenant=tenant,
            knowledge_base_id=kb.id,
            filename="live_policy.pdf",
            content_type="application/pdf",
            data=_make_pdf("Enterprise security keys rotate every 90 days."),
            title="Live Policy",
        )
        storage_key_to_clean = uploaded.storage_key

        runner = DocumentIngestionRunner(db=session, storage=storage, settings=settings)
        count = await runner.process_document(org.id, uploaded.document_id)
        assert count == 1

        doc_service.delete_document(tenant=tenant, document_id=uploaded.document_id)
        storage_key_to_clean = None
    finally:
        if storage_key_to_clean:
            try:
                storage.delete_object(storage_key_to_clean)
            except Exception:
                pass
        session.rollback()
        session.query(Organization).filter(Organization.slug.like("live-doc-%")).delete(
            synchronize_session=False
        )
        session.commit()
        session.close()
        engine.dispose()
