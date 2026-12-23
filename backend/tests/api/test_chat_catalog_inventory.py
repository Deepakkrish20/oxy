"""API tests verifying permission-aware workspace document catalog queries in Chat."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_chat_service, get_db_session
from app.core.config import Settings
from app.core.security import create_access_token
from app.db.models import Document, DocumentChunk, KnowledgeBase, Organization, User
from app.main import app
from app.services.chat import ChatService
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.config_service import LLMProviderConfigService
from app.services.llm.gateway import LLMGateway
from app.services.rag import PgVectorSearchService, RetrievalService
from app.services.rag.orchestrator import RAGOrchestrator


class _EchoCatalogGateway(LLMGateway):
    async def complete(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        user_msg = messages[-1].content
        assert "Handbook.docx" in user_msg
        assert "Minutes.docx" in user_msg
        return LLMResponse(
            content="Indexed files: Handbook.docx and Minutes.docx in Company KB.",
            provider="ollama",
            model="stub-1b",
            usage={"prompt_tokens": 50, "completion_tokens": 18, "total_tokens": 68},
        )


def test_chat_answers_indexed_document_inventory_with_citations(
    db_session: Session, monkeypatch
) -> None:
    """Asking 'what all document is indexed' lists permitted docs with grounded citations."""
    org = Organization(name="Catalog Test Org", slug="catalog-test-org")
    db_session.add(org)
    db_session.flush()

    user = User(
        organization_id=org.id,
        email="tester@catalog.test",
        full_name="Catalog Tester",
        hashed_password="x",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Company KB", description="Primary docs")
    db_session.add_all([user, kb])
    db_session.flush()

    doc1 = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Handbook.docx",
        storage_key="kbs/handbook.docx",
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        status="indexed",
        chunk_count=3,
    )
    doc2 = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Minutes.docx",
        storage_key="kbs/minutes.docx",
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        status="indexed",
        chunk_count=0,
    )
    hidden_doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="SecretHidden.pdf",
        storage_key="kbs/secret.pdf",
        content_type="application/pdf",
        status="indexed",
        chunk_count=2,
        is_hidden=True,
    )
    db_session.add_all([doc1, doc2, hidden_doc])
    db_session.flush()

    db_session.add(
        DocumentChunk(
            organization_id=org.id,
            knowledge_base_id=kb.id,
            document_id=doc2.id,
            chunk_index=0,
            content="Quarterly engineering alignment meeting notes and deliverables.",
        )
    )
    db_session.commit()

    embedder = EmbeddingService(
        LocalHashEmbeddingProvider(dimensions=768, model_name="local-hash-v1")
    )
    vec_store = PgVectorSearchService(db=db_session, dimensions=768, expected_model="local-hash-v1")
    retrieval = RetrievalService(embedding_service=embedder, vector_search=vec_store)
    gateway = _EchoCatalogGateway(default_provider_name="ollama")

    monkeypatch.setattr(
        LLMProviderConfigService,
        "build_gateway_for_organization",
        lambda self, org_id, base_gateway=None: gateway,
    )

    def _override_db():
        yield db_session

    def _override_chat():
        rag = RAGOrchestrator(retrieval_service=retrieval, llm_gateway=gateway)
        return ChatService(
            db=db_session,
            rag_orchestrator=rag,
            settings=Settings(APP_ENV="test"),
        )

    app.dependency_overrides[get_db_session] = _override_db
    app.dependency_overrides[get_chat_service] = _override_chat
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(org.id), "role": "admin"},
    )
    headers = {"Authorization": f"Bearer {token}"}

    try:
        with TestClient(app) as client:
            res = client.post(
                "/api/v1/chat/completions",
                headers=headers,
                json={
                    "message": "what all document is indexed",
                    "knowledge_base_ids": [str(kb.id)],
                    "allow_general_fallback": True,
                },
            )
            assert res.status_code == 200
            data = res.json()["data"]
            assert data["grounded"] is True
            titles = {c["document_title"] for c in data["citations"]}
            assert titles == {"Handbook.docx", "Minutes.docx"}
            assert "SecretHidden.pdf" not in titles
            assert "Handbook.docx" in data["content"]
    finally:
        app.dependency_overrides.clear()
