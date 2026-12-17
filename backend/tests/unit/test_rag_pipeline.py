"""Unit tests for RAG permission filters, context ranking, grounded answers, and empty results."""

import json
import uuid

import httpx

from app.core.config import Settings
from app.schemas.rag import DocumentChunkDTO, RetrievalQueryDTO, RetrievedChunkDTO
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.rag import (
    EMPTY_RETRIEVAL_MESSAGE,
    ContextBuilder,
    RAGOrchestrator,
    RetrievalPermissions,
    RetrievalServiceInterface,
    apply_permission_filters,
)


class StubRetrievalService(RetrievalServiceInterface):
    def __init__(self, results: list[RetrievedChunkDTO]) -> None:
        self._results = results
        self.last_query: RetrievalQueryDTO | None = None

    async def retrieve(self, query: RetrievalQueryDTO) -> list[RetrievedChunkDTO]:
        self.last_query = query
        return self._results


def _mock_gateway(captured_bodies: list[dict], response_text: str = "Grounded answer [Source 1]."):
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode())
        captured_bodies.append(body)
        if body.get("stream"):
            ndjson = (
                json.dumps({"message": {"content": "Grounded "}})
                + "\n"
                + json.dumps({"message": {"content": "stream"}})
                + "\n"
            )
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "message": {"content": response_text},
                "prompt_eval_count": 20,
                "eval_count": 8,
            },
        )

    settings = Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
        OPTIONAL_AI_PROVIDER="ollama",
    )
    gateway = LLMGateway(settings=settings)
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))
    return gateway


def test_apply_permission_filters_enforces_tenant_kb_and_metadata() -> None:
    org_a = uuid.uuid4()
    org_b = uuid.uuid4()
    kb_1 = uuid.uuid4()
    kb_2 = uuid.uuid4()

    # Cross-organization query blocked
    assert (
        apply_permission_filters(
            RetrievalQueryDTO(organization_id=org_b, query="hi"),
            RetrievalPermissions(organization_id=org_a),
        )
        is None
    )

    # Empty allowed KBs blocked
    assert (
        apply_permission_filters(
            RetrievalQueryDTO(organization_id=org_a, query="hi"),
            RetrievalPermissions(organization_id=org_a, allowed_knowledge_base_ids=[]),
        )
        is None
    )

    # Requesting disallowed KB returns None
    assert (
        apply_permission_filters(
            RetrievalQueryDTO(organization_id=org_a, knowledge_base_ids=[kb_2], query="hi"),
            RetrievalPermissions(organization_id=org_a, allowed_knowledge_base_ids=[kb_1]),
        )
        is None
    )

    # Metadata scope overrides user filter on conflicting key
    scoped = apply_permission_filters(
        RetrievalQueryDTO(
            organization_id=org_a,
            knowledge_base_ids=[kb_1, kb_2],
            metadata_filters={"tier": "secret", "year": 2026},
            query="hi",
        ),
        RetrievalPermissions(
            organization_id=org_a,
            allowed_knowledge_base_ids=[kb_1],
            required_metadata_scope={"tier": "public"},
        ),
    )
    assert scoped is not None
    assert scoped.knowledge_base_ids == [kb_1]
    assert scoped.metadata_filters == {"tier": "public", "year": 2026}


def test_context_builder_deduplicates_ranks_and_enforces_budget() -> None:
    org_id = uuid.uuid4()
    kb_id = uuid.uuid4()
    doc_1 = uuid.uuid4()
    doc_2 = uuid.uuid4()

    candidates = [
        RetrievedChunkDTO(
            chunk=DocumentChunkDTO(
                document_id=doc_1,
                organization_id=org_id,
                knowledge_base_id=kb_id,
                chunk_index=0,
                content="A" * 50,
                metadata={"source": "doc1.pdf"},
            ),
            score=0.6,
        ),
        # Duplicate chunk with higher score should win
        RetrievedChunkDTO(
            chunk=DocumentChunkDTO(
                document_id=doc_1,
                organization_id=org_id,
                knowledge_base_id=kb_id,
                chunk_index=0,
                content="A" * 50,
                metadata={"source": "doc1.pdf"},
            ),
            score=0.92,
        ),
        RetrievedChunkDTO(
            chunk=DocumentChunkDTO(
                document_id=doc_2,
                organization_id=org_id,
                knowledge_base_id=kb_id,
                chunk_index=1,
                content="B" * 80,
                metadata={"source": "doc2.pdf"},
            ),
            score=0.80,
        ),
    ]

    builder = ContextBuilder(max_chunks=5, max_context_chars=100)
    built = builder.build(candidates)
    # Only doc_1 (50 chars) fits under 100-char budget since 50+80 > 100
    assert len(built.selected_chunks) == 1
    assert built.selected_chunks[0].score == 0.92
    assert len(built.citations) == 1
    assert built.citations[0].document_id == doc_1


async def test_rag_orchestrator_grounded_answer_and_citations() -> None:
    org_id = uuid.uuid4()
    kb_id = uuid.uuid4()
    doc_id = uuid.uuid4()

    retrieved = [
        RetrievedChunkDTO(
            chunk=DocumentChunkDTO(
                document_id=doc_id,
                organization_id=org_id,
                knowledge_base_id=kb_id,
                chunk_index=0,
                content="Employees receive 20 days of annual paid leave.",
                metadata={"source": "hr_handbook.pdf"},
            ),
            score=0.95,
        )
    ]
    captured_bodies: list[dict] = []
    orchestrator = RAGOrchestrator(
        retrieval_service=StubRetrievalService(retrieved),
        llm_gateway=_mock_gateway(captured_bodies),
    )

    response = await orchestrator.answer_query(
        query=RetrievalQueryDTO(organization_id=org_id, query="How many leave days?"),
        permissions=RetrievalPermissions(organization_id=org_id),
    )

    assert response.grounded is True
    assert response.answer.content == "Grounded answer [Source 1]."
    assert len(response.citations) == 1
    assert response.citations[0].document_id == doc_id
    assert response.citations[0].chunk_index == 0
    assert "Employees receive 20 days" in captured_bodies[0]["messages"][1]["content"]


async def test_rag_orchestrator_empty_retrieval_never_fabricates_sources() -> None:
    org_id = uuid.uuid4()
    captured_bodies: list[dict] = []
    orchestrator = RAGOrchestrator(
        retrieval_service=StubRetrievalService([]),
        llm_gateway=_mock_gateway(captured_bodies),
    )

    # Default mode: does not call LLM and clearly states no supporting context was found
    resp = await orchestrator.answer_query(
        query=RetrievalQueryDTO(organization_id=org_id, query="Unknown topic?"),
        permissions=RetrievalPermissions(organization_id=org_id),
    )
    assert resp.grounded is False
    assert resp.citations == []
    assert resp.sources == []
    assert resp.answer.content == EMPTY_RETRIEVAL_MESSAGE
    assert captured_bodies == []

    # Fallback mode: calls LLM without context, still grounded=False and citations=[]
    fallback = await orchestrator.answer_query(
        query=RetrievalQueryDTO(organization_id=org_id, query="Unknown topic?"),
        permissions=RetrievalPermissions(organization_id=org_id),
        allow_ungrounded_fallback=True,
    )
    assert fallback.grounded is False
    assert fallback.citations == []
    assert len(captured_bodies) == 1


async def test_rag_orchestrator_streaming_and_empty_stream() -> None:
    org_id = uuid.uuid4()
    kb_id = uuid.uuid4()
    doc_id = uuid.uuid4()

    captured: list[dict] = []
    orchestrator = RAGOrchestrator(
        retrieval_service=StubRetrievalService(
            [
                RetrievedChunkDTO(
                    chunk=DocumentChunkDTO(
                        document_id=doc_id,
                        organization_id=org_id,
                        knowledge_base_id=kb_id,
                        chunk_index=0,
                        content="Streaming RAG context.",
                    ),
                    score=0.9,
                )
            ]
        ),
        llm_gateway=_mock_gateway(captured),
    )
    citations, grounded, token_iter = await orchestrator.stream_answer(
        query=RetrievalQueryDTO(organization_id=org_id, query="Stream?"),
        permissions=RetrievalPermissions(organization_id=org_id),
    )
    tokens = [t async for t in token_iter]
    assert grounded is True
    assert len(citations) == 1
    assert tokens == ["Grounded ", "stream"]

    empty_orchestrator = RAGOrchestrator(
        retrieval_service=StubRetrievalService([]),
        llm_gateway=_mock_gateway([]),
    )
    c2, g2, empty_iter = await empty_orchestrator.stream_answer(
        query=RetrievalQueryDTO(organization_id=org_id, query="Missing?"),
        permissions=RetrievalPermissions(organization_id=org_id),
    )
    empty_tokens = [t async for t in empty_iter]
    assert g2 is False
    assert c2 == []
    assert empty_tokens == [EMPTY_RETRIEVAL_MESSAGE]
