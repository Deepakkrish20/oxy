"""API tests for Module 7 enriched citation metadata (title, type, URL, timestamp)."""

import json

import httpx
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_llm_gateway
from app.core.security import create_access_token
from app.db.models import Document, KnowledgeBase, Organization, User
from app.main import app
from app.schemas.rag import DocumentChunkDTO
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.rag import ChunkIngestionService, PgVectorSearchService


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


def _mock_gateway() -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        if payload.get("stream"):
            ndjson = (
                json.dumps({"message": {"content": "Vacation policy allows 20 days [Source 1]."}})
                + "\n"
            )
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "model": "llama3.2",
                "message": {"content": "Vacation policy allows 20 days [Source 1]."},
            },
        )

    gateway = LLMGateway()
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))
    gateway.set_default_provider("ollama")
    return gateway


async def test_citations_include_document_title_source_type_and_url(db_session: Session) -> None:
    """Verify citations carry document_title, content_type, source_type, and source_url."""
    org = Organization(name="Cite Org", slug="cite-org")
    db_session.add(org)
    db_session.flush()

    alice = User(
        organization_id=org.id,
        email="alice@cite.local",
        full_name="Alice",
        hashed_password="h",
    )
    kb = KnowledgeBase(organization_id=org.id, name="HR Docs")
    db_session.add_all([alice, kb])
    db_session.flush()

    pdf_doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Employee_Leave_Guide.pdf",
        storage_key=f"{org.id}/leave.pdf",
        content_type="application/pdf",
        status="indexed",
    )
    web_doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Remote Stipend Wiki",
        storage_key=f"{org.id}/stipend.html",
        content_type="text/html",
        external_source_id="https://docs.cube.example/stipend",
        status="indexed",
    )
    db_session.add_all([pdf_doc, web_doc])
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
                content="Employee vacation leave allows 20 paid days annually.",
            ),
            DocumentChunkDTO(
                document_id=web_doc.id,
                organization_id=org.id,
                knowledge_base_id=kb.id,
                chunk_index=0,
                content="Vacation stipend and home office benefit guidelines.",
            ),
        ]
    )
    db_session.commit()

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = _mock_gateway
    try:
        client = TestClient(app)
        headers = _auth_header(alice)

        res = client.post(
            "/api/v1/chat/completions",
            headers=headers,
            json={"message": "What is the employee vacation leave allowance?"},
        )
        assert res.status_code == 200, res.text
        body = res.json()["data"]
        citations = body["citations"]
        assert len(citations) >= 1

        by_doc = {c["document_id"]: c for c in citations}
        if str(pdf_doc.id) in by_doc:
            c_pdf = by_doc[str(pdf_doc.id)]
            assert c_pdf["document_title"] == "Employee_Leave_Guide.pdf"
            assert c_pdf["content_type"] == "application/pdf"
            assert c_pdf["source_type"] == "pdf"
            assert c_pdf["source_url"] is None
            assert c_pdf["updated_at"] is not None

        if str(web_doc.id) in by_doc:
            c_web = by_doc[str(web_doc.id)]
            assert c_web["document_title"] == "Remote Stipend Wiki"
            assert c_web["source_type"] == "web"
            assert c_web["source_url"] == "https://docs.cube.example/stipend"

        # History endpoint also returns enriched citations
        hist = client.get(
            f"/api/v1/chat/conversations/{body['conversation_id']}/messages",
            headers=headers,
        )
        assert hist.status_code == 200
        asst_msgs = [m for m in hist.json()["data"]["items"] if m["role"] == "assistant"]
        assert asst_msgs[0]["citations"][0]["document_title"] is not None
    finally:
        app.dependency_overrides.clear()
