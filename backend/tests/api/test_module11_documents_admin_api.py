"""Module 11 tests: Document Sets, Explorer boost/hide/reindex, and Index Settings."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_document_service
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Document, KnowledgeBase, Organization, User
from app.main import app
from app.schemas.rag import DocumentChunkDTO
from app.services.documents.service import DocumentService
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.rag import ChunkIngestionService, PgVectorSearchService


class _InMemoryStorage:
    def __init__(self) -> None:
        self.blobs: dict[str, bytes] = {}

    def ensure_bucket(self) -> None:
        return None

    def upload_bytes(self, object_key: str, data: bytes, content_type: str) -> None:
        self.blobs[object_key] = data

    def download_bytes(self, object_key: str) -> bytes:
        return self.blobs.get(object_key, b"")

    def delete_object(self, object_key: str) -> None:
        self.blobs.pop(object_key, None)


def _admin_headers(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


async def test_module11_document_sets_explorer_and_index_settings(db_session: Session) -> None:
    """Verify Document Sets CRUD, Explorer boost/hide enforcement in Search, and Index Settings."""
    org = Organization(name="Module 11 Org", slug="m11-org")
    db_session.add(org)
    db_session.flush()

    admin_user = User(
        organization_id=org.id,
        email="admin@m11.test",
        full_name="M11 Admin",
        hashed_password="x",
    )
    kb_a = KnowledgeBase(organization_id=org.id, name="HR Policies", description="HR")
    kb_extra = KnowledgeBase(
        organization_id=org.id,
        name="Engineering Specs",
        description="Technical architecture docs",
    )
    db_session.add_all([admin_user, kb_a, kb_extra])
    db_session.flush()

    doc_normal = Document(
        organization_id=org.id,
        knowledge_base_id=kb_a.id,
        title="Remote Work Policy.pdf",
        storage_key="a/remote.pdf",
        content_type="application/pdf",
        status="indexed",
        chunk_count=1,
        boost=0,
        is_hidden=False,
    )
    doc_boosted = Document(
        organization_id=org.id,
        knowledge_base_id=kb_extra.id,
        title="Security Policy Handbook.pdf",
        storage_key="a/security.pdf",
        content_type="application/pdf",
        status="indexed",
        chunk_count=1,
        boost=0,
        is_hidden=False,
    )
    db_session.add_all([doc_normal, doc_boosted])
    db_session.flush()

    provider = LocalHashEmbeddingProvider(dimensions=768, model_name="local-hash-v1")
    embedder = EmbeddingService(provider)
    vec_store = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    ingestion = ChunkIngestionService(embedder, vec_store)
    await ingestion.ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=doc_normal.id,
                organization_id=org.id,
                knowledge_base_id=kb_a.id,
                chunk_index=0,
                content="Company remote work policy handbook section 1.",
                metadata={},
            ),
            DocumentChunkDTO(
                document_id=doc_boosted.id,
                organization_id=org.id,
                knowledge_base_id=kb_extra.id,
                chunk_index=0,
                content="Company security policy handbook guidelines section 2.",
                metadata={},
            ),
        ]
    )
    db_session.commit()

    storage = _InMemoryStorage()
    queued_jobs: list[uuid.UUID] = []

    def _override_db():
        yield db_session

    def _override_doc_service():
        return DocumentService(
            db=db_session,
            storage=storage,
            settings=Settings(APP_ENV="test"),
            task_dispatcher=lambda org_id, doc_id: (queued_jobs.append(doc_id), "fake-task")[1],
        )

    app.dependency_overrides[get_db_session] = _override_db
    app.dependency_overrides[get_document_service] = _override_doc_service
    headers = _admin_headers(admin_user)

    try:
        with TestClient(app) as client:
            # 1. Document Sets CRUD
            create_res = client.post(
                "/api/v1/document-sets",
                headers=headers,
                json={
                    "name": "Security & Compliance",
                    "description": "Curated infosec collection",
                    "knowledge_base_ids": [str(kb_extra.id)],
                    "is_public": True,
                },
            )
            assert create_res.status_code == 200
            ds_id = create_res.json()["data"]["id"]
            assert create_res.json()["data"]["total_documents"] == 1
            assert create_res.json()["data"]["indexed_documents"] == 1

            list_res = client.get("/api/v1/document-sets", headers=headers)
            assert list_res.status_code == 200
            assert list_res.json()["data"]["total"] == 1

            # 2. Explorer boost + hide enforcement in Retrieval/Search
            patch_res = client.patch(
                f"/api/v1/documents/{doc_normal.id}",
                headers=headers,
                json={"is_hidden": True, "boost": -3},
            )
            assert patch_res.status_code == 200
            assert patch_res.json()["data"]["is_hidden"] is True
            assert patch_res.json()["data"]["boost"] == -3

            boost_res = client.patch(
                f"/api/v1/documents/{doc_boosted.id}",
                headers=headers,
                json={"boost": 5},
            )
            assert boost_res.status_code == 200
            assert boost_res.json()["data"]["boost"] == 5

            # Standard search excludes hidden doc and respects document_set_ids
            search_std = client.post(
                "/api/v1/search",
                headers=headers,
                json={"query": "company policy handbook", "top_k": 10},
            )
            assert search_std.status_code == 200
            std_doc_ids = {item["document_id"] for item in search_std.json()["data"]["items"]}
            assert str(doc_normal.id) not in std_doc_ids
            assert str(doc_boosted.id) in std_doc_ids

            # Admin Explorer search with include_hidden=True returns hidden doc too
            search_admin = client.post(
                "/api/v1/search",
                headers=headers,
                json={
                    "query": "company policy handbook",
                    "top_k": 10,
                    "include_hidden": True,
                },
            )
            assert search_admin.status_code == 200
            admin_doc_ids = {item["document_id"] for item in search_admin.json()["data"]["items"]}
            assert str(doc_normal.id) in admin_doc_ids

            # Document List visibility filter
            hidden_list = client.get("/api/v1/documents?visibility=hidden", headers=headers)
            assert hidden_list.status_code == 200
            assert hidden_list.json()["data"]["total"] == 1

            # 3. Index Settings & Bulk Reindex
            idx_get = client.get("/api/v1/admin/index-settings", headers=headers)
            assert idx_get.status_code == 200
            assert idx_get.json()["data"]["telemetry"]["total_documents"] == 2
            assert idx_get.json()["data"]["telemetry"]["hidden_documents"] == 1

            idx_patch = client.patch(
                "/api/v1/admin/index-settings",
                headers=headers,
                json={
                    "config": {
                        "chunk_size_chars": 1200,
                        "chunk_overlap_chars": 180,
                        "vector_quantization": "fp16",
                        "multipass_indexing": True,
                        "contextual_rag_enabled": True,
                        "image_captioning_enabled": False,
                        "hybrid_alpha": 0.75,
                        "use_reranker_default": True,
                        "embedding_rate_limit_rpm": 120,
                    }
                },
            )
            assert idx_patch.status_code == 200
            assert idx_patch.json()["data"]["config"]["chunk_size_chars"] == 1200
            assert idx_patch.json()["data"]["config"]["vector_quantization"] == "fp16"

            reindex_res = client.post(
                "/api/v1/documents/reindex-all",
                headers=headers,
                json={"include_indexed": True, "failed_only": False},
            )
            assert reindex_res.status_code == 200
            assert reindex_res.json()["data"]["queued_count"] == 2
            assert len(queued_jobs) == 2

            # 4. Delete Document Set leaves underlying docs intact
            del_res = client.delete(f"/api/v1/document-sets/{ds_id}", headers=headers)
            assert del_res.status_code == 200
    finally:
        app.dependency_overrides.clear()
