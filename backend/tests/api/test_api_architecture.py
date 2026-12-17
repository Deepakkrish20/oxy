"""Tests for Phase 3 API routing, OpenAPI docs, schema validation, and error handling."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import TenantContext, get_current_tenant_context
from app.db.models import KnowledgeBase, Organization
from app.db.repositories import TenantScopedRepository
from app.main import app


def test_openapi_schema_and_docs_expose_v1_contracts() -> None:
    client = TestClient(app)

    docs_resp = client.get("/docs")
    assert docs_resp.status_code == 200

    schema_resp = client.get("/openapi.json")
    assert schema_resp.status_code == 200
    spec = schema_resp.json()

    tag_names = {tag["name"] for tag in spec.get("tags", [])}
    assert {"Health", "Chat", "Documents", "Knowledge Bases"}.issubset(tag_names)

    paths = set(spec.get("paths", {}).keys())
    expected_paths = {
        "/api/v1/health",
        "/api/v1/chat/completions",
        "/api/v1/chat/conversations",
        "/api/v1/chat/conversations/{conversation_id}",
        "/api/v1/chat/conversations/{conversation_id}/messages",
        "/api/v1/documents/upload",
        "/api/v1/documents",
        "/api/v1/documents/{document_id}",
        "/api/v1/knowledge-bases",
        "/api/v1/knowledge-bases/{knowledge_base_id}",
    }
    assert expected_paths.issubset(paths)
    assert "ErrorResponse" in spec["components"]["schemas"]


def test_request_id_propagation_and_404_error_envelope() -> None:
    client = TestClient(app)
    resp = client.get("/api/v1/nonexistent-endpoint", headers={"X-Request-ID": "req-trace-123"})

    assert resp.status_code == 404
    assert resp.headers["X-Request-ID"] == "req-trace-123"
    body = resp.json()
    assert body["success"] is False
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["request_id"] == "req-trace-123"


def test_validation_errors_return_standardized_422_envelope() -> None:
    app.dependency_overrides[get_current_tenant_context] = lambda: TenantContext(
        user_id=uuid.uuid4(),
        organization_id=uuid.uuid4(),
    )
    try:
        client = TestClient(app)

        # Empty message rejected by ChatQueryRequest
        chat_resp = client.post("/api/v1/chat/completions", json={"message": ""})
        assert chat_resp.status_code == 422
        assert chat_resp.json()["success"] is False
        assert chat_resp.json()["error"]["code"] == "VALIDATION_ERROR"
        assert isinstance(chat_resp.json()["error"]["details"], list)

        # Out-of-range pagination rejected by get_pagination_params
        page_resp = client.get("/api/v1/chat/conversations?limit=500")
        assert page_resp.status_code == 422
        assert page_resp.json()["error"]["code"] == "VALIDATION_ERROR"

        # Invalid UUID path parameter rejected
        doc_resp = client.get("/api/v1/documents/not-a-uuid")
        assert doc_resp.status_code == 422
        assert doc_resp.json()["error"]["code"] == "VALIDATION_ERROR"

        # Too-short knowledge base name rejected
        kb_resp = client.post("/api/v1/knowledge-bases", json={"name": "A"})
        assert kb_resp.status_code == 422
        assert kb_resp.json()["error"]["code"] == "VALIDATION_ERROR"
    finally:
        app.dependency_overrides.clear()


def test_valid_contract_requests_return_501_not_implemented() -> None:
    client = TestClient(app)

    upload_resp = client.post(
        "/api/v1/documents/upload",
        json={
            "knowledge_base_id": str(uuid.uuid4()),
            "title": "policy.pdf",
            "content_type": "application/pdf",
        },
    )
    assert upload_resp.status_code == 501
    assert upload_resp.json()["error"]["code"] == "NOT_IMPLEMENTED"

    kb_resp = client.post(
        "/api/v1/knowledge-bases",
        json={"name": "Engineering Docs", "description": "Architecture references"},
    )
    assert kb_resp.status_code == 501
    assert kb_resp.json()["error"]["code"] == "NOT_IMPLEMENTED"


def test_tenant_scoped_repository_crud_conventions(db_session: Session) -> None:
    org_a = Organization(name="Org A", slug="org-a")
    org_b = Organization(name="Org B", slug="org-b")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    repo = TenantScopedRepository(db_session, KnowledgeBase)
    created = repo.create(KnowledgeBase(organization_id=org_a.id, name="Tenant A KB"))
    db_session.commit()

    assert repo.count_by_organization(org_a.id) == 1
    assert repo.count_by_organization(org_b.id) == 0
    assert repo.delete_by_id(org_b.id, created.id) is False
    assert repo.delete_by_id(org_a.id, created.id) is True
    db_session.commit()
    assert repo.count_by_organization(org_a.id) == 0
