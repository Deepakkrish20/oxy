"""API tests for Module 8 faceted search, query expansion, time range, and source types."""

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.core.security import create_access_token
from app.db.models import Document, KnowledgeBase, Organization, User
from app.main import app
from app.schemas.rag import DocumentChunkDTO
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.rag import ChunkIngestionService, PgVectorSearchService


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


async def test_faceted_search_source_types_time_range_and_expansion(db_session: Session) -> None:
    """Verify source_counts, source_types filter, time_range filter, and expand_query."""
    org = Organization(name="Search Org", slug="search-m8-org")
    db_session.add(org)
    db_session.flush()

    alice = User(
        organization_id=org.id,
        email="alice@search.local",
        full_name="Alice",
        hashed_password="h",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Engineering & HR")
    db_session.add_all([alice, kb])
    db_session.flush()

    pdf_doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Travel_Reimbursement_Policy.pdf",
        storage_key=f"{org.id}/travel.pdf",
        content_type="application/pdf",
        status="indexed",
    )
    web_doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Legacy Travel Wiki",
        storage_key=f"{org.id}/legacy.html",
        content_type="text/html",
        external_source_id="https://wiki.cube.local/travel",
        status="indexed",
    )
    db_session.add_all([pdf_doc, web_doc])
    db_session.flush()

    # Backdate web_doc to test time_range filtering
    web_doc.updated_at = datetime.now(UTC) - timedelta(days=90)
    db_session.commit()

    emb = EmbeddingService(
        provider=LocalHashEmbeddingProvider(model_name="local-hash-v1", dimensions=768),
        expected_dimensions=768,
    )
    store = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    ingestion = ChunkIngestionService(emb, store)
    await ingestion.ingest_chunks(
        [
            DocumentChunkDTO(
                document_id=pdf_doc.id,
                organization_id=org.id,
                knowledge_base_id=kb.id,
                chunk_index=0,
                content="Travel reimbursement covers flights and hotel expenses up to policy cap.",
            ),
            DocumentChunkDTO(
                document_id=web_doc.id,
                organization_id=org.id,
                knowledge_base_id=kb.id,
                chunk_index=0,
                content="Travel wiki notes on reimbursement receipts and allowance.",
            ),
        ]
    )
    db_session.commit()

    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)
        headers = _auth_header(alice)

        res_all = client.post(
            "/api/v1/search",
            headers=headers,
            json={"query": "reimbursement stipend", "expand_query": True},
        )
        assert res_all.status_code == 200, res_all.text
        data_all = res_all.json()["data"]
        assert data_all["total"] == 2
        assert data_all["source_counts"]["pdf"] == 1
        assert data_all["source_counts"]["web"] == 1
        assert len(data_all["expanded_queries"]) >= 1
        assert data_all["items"][0]["knowledge_base_name"] == "Engineering & HR"

        # Filter by source_types=["web"]
        res_web = client.post(
            "/api/v1/search",
            headers=headers,
            json={"query": "reimbursement", "source_types": ["web"]},
        )
        assert res_web.status_code == 200
        web_items = res_web.json()["data"]["items"]
        assert len(web_items) == 1
        assert web_items[0]["source_type"] == "web"
        assert web_items[0]["source_url"] == "https://wiki.cube.local/travel"

        # Filter by time_range="week" excludes 90-day-old web_doc
        res_recent = client.post(
            "/api/v1/search",
            headers=headers,
            json={"query": "reimbursement", "time_range": "week"},
        )
        assert res_recent.status_code == 200
        recent_items = res_recent.json()["data"]["items"]
        assert len(recent_items) == 1
        assert recent_items[0]["document_id"] == str(pdf_doc.id)
    finally:
        app.dependency_overrides.clear()
