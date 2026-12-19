"""API tests for Module 10 Admin Connectors Indexing Status telemetry overview."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.core.security import create_access_token
from app.db.models import Document, KnowledgeBase, Organization, User
from app.main import app


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


def test_indexing_overview_aggregates_connectors_docs_and_bins(db_session: Session) -> None:
    """Verify GET /connectors/overview computes fleet stats, doc counts, and throughput bins."""
    org = Organization(name="Index Telemetry Org", slug="idx-tel-org")
    db_session.add(org)
    db_session.flush()

    admin = User(
        organization_id=org.id,
        email="idx@tel.local",
        full_name="Index Admin",
        hashed_password="h",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Engineering Wiki")
    db_session.add_all([admin, kb])
    db_session.flush()

    doc1 = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Arch_Spec.pdf",
        storage_key=f"{org.id}/arch.pdf",
        content_type="application/pdf",
        status="indexed",
    )
    doc2 = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Runbook.md",
        storage_key=f"{org.id}/runbook.md",
        content_type="text/markdown",
        status="pending",
    )
    db_session.add_all([doc1, doc2])
    db_session.commit()

    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)
        headers = _auth_header(admin)

        created = client.post(
            "/api/v1/connectors/configs",
            headers=headers,
            json={
                "knowledge_base_id": str(kb.id),
                "connector_type": "web_url",
                "name": "Cube Docs Site",
                "config": {"urls": ["https://docs.cube.example"], "max_pages": 3},
                "sync_interval_minutes": 60,
                "is_enabled": True,
            },
        )
        assert created.status_code == 200, created.text
        cfg_id = created.json()["data"]["id"]

        # Pause and inspect overview
        paused = client.patch(
            f"/api/v1/connectors/configs/{cfg_id}",
            headers=headers,
            json={"is_enabled": False},
        )
        assert paused.status_code == 200

        overview_res = client.get("/api/v1/connectors/overview?window=7d", headers=headers)
        assert overview_res.status_code == 200, overview_res.text
        data = overview_res.json()["data"]
        assert data["window"] == "7d"
        assert data["paused_connectors"] == 1
        assert data["active_connectors"] == 0
        assert data["total_docs_indexed"] == 1
        assert data["pending_docs_count"] == 1
        assert len(data["throughput_bins"]) == 7
        assert len(data["connectors"]) == 1
        assert data["connectors"][0]["knowledge_base_name"] == "Engineering Wiki"
        assert data["connectors"][0]["indexed_docs_count"] == 1
    finally:
        app.dependency_overrides.clear()
