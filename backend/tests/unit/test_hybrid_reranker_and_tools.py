"""Unit tests for Hybrid RRF fusion, CrossSignalReranker, AST calculator, and ToolExecutor."""

import json
import uuid

import httpx
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.context import TenantContext
from app.db.models import Document, KnowledgeBase, Organization, User
from app.schemas.rag import DocumentChunkDTO, RetrievedChunkDTO
from app.services.agents.tool_executor import AgentToolExecutor
from app.services.agents.tools import (
    ToolExecutionContext,
    build_default_agent_tool_registry,
)
from app.services.embeddings import EmbeddingService, LocalHashEmbeddingProvider
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.rag import (
    CrossSignalReranker,
    HybridSearchService,
    PgVectorSearchService,
)


def _dummy_chunk(doc_id: uuid.UUID, kb_id: uuid.UUID, idx: int, content: str, score: float):
    return RetrievedChunkDTO(
        chunk=DocumentChunkDTO(
            document_id=doc_id,
            organization_id=uuid.uuid4(),
            knowledge_base_id=kb_id,
            chunk_index=idx,
            content=content,
        ),
        score=score,
    )


def test_rrf_fusion_boosts_dual_signal_and_filters_weak_noise() -> None:
    doc_1 = uuid.uuid4()
    doc_2 = uuid.uuid4()
    kb_id = uuid.uuid4()

    hybrid = HybridSearchService(
        embedding_service=EmbeddingService(
            provider=LocalHashEmbeddingProvider(dimensions=768), expected_dimensions=768
        ),
        vector_search=PgVectorSearchService(db=None, dimensions=768),  # type: ignore[arg-type]
    )

    vec_hits = [
        _dummy_chunk(doc_1, kb_id, 0, "Quarterly expense reimbursement limits.", 0.65),
        _dummy_chunk(doc_2, kb_id, 0, "Quarterly software license policy.", 0.66),
    ]
    kw_hits = [
        _dummy_chunk(doc_1, kb_id, 0, "Quarterly expense reimbursement limits.", 0.90),
    ]
    fused = hybrid.fuse_rankings(vec_hits, kw_hits, top_k=5)
    assert len(fused) == 2
    assert fused[0].chunk.document_id == doc_1
    assert fused[0].chunk.metadata["retrieval_signals"]["vector_score"] == 0.65
    assert fused[0].chunk.metadata["retrieval_signals"]["keyword_score"] == 0.9

    # When vector returns empty, weak lexical hits (<0.35) are suppressed
    assert hybrid.fuse_rankings([], [_dummy_chunk(doc_2, kb_id, 1, "noise", 0.20)], top_k=5) == []


async def test_cross_signal_reranker_promotes_exact_phrase_coverage() -> None:
    doc_1 = uuid.uuid4()
    doc_2 = uuid.uuid4()
    kb_id = uuid.uuid4()

    reranker = CrossSignalReranker()
    candidates = [
        _dummy_chunk(doc_1, kb_id, 0, "General office furniture and supplies guideline.", 0.72),
        _dummy_chunk(
            doc_2,
            kb_id,
            0,
            "Lost laptop SLA requires reporting to IT security within 4 hours.",
            0.70,
        ),
    ]
    ranked = await reranker.rerank("lost laptop SLA reporting", candidates, top_k=2)
    assert ranked[0].chunk.document_id == doc_2
    assert "rerank_score" in ranked[0].chunk.metadata


async def test_builtin_tools_and_executor_respect_permissions(db_session: Session) -> None:
    org = Organization(name="Tools Org", slug=f"tools-{uuid.uuid4().hex[:6]}")
    db_session.add(org)
    db_session.flush()
    user = User(organization_id=org.id, email="t@tools.example", full_name="T", hashed_password="h")
    kb = KnowledgeBase(organization_id=org.id, name="Finance KB")
    db_session.add_all([user, kb])
    db_session.flush()
    doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="budget.pdf",
        storage_key=f"{org.id}/budget.pdf",
        content_type="application/pdf",
    )
    db_session.add(doc)
    db_session.commit()

    registry = build_default_agent_tool_registry()
    ctx = ToolExecutionContext(
        db=db_session,
        tenant=TenantContext(user_id=user.id, organization_id=org.id, role="admin"),
        allowed_knowledge_base_ids=[kb.id],
    )

    calc_ok = await registry.get("calculator").execute({"expression": "round(1000 / 12, 2)"}, ctx)
    assert calc_ok.success is True
    assert calc_ok.output.endswith("83.33")

    calc_bad = await registry.get("calculator").execute({"expression": "10 / 0"}, ctx)
    assert calc_bad.success is False

    calc_inject = await registry.get("calculator").execute(
        {"expression": "__import__('os').system('echo hi')"}, ctx
    )
    assert calc_inject.success is False

    stats_res = await registry.get("knowledge_base_stats").execute({}, ctx)
    assert stats_res.success is True
    assert "Finance KB: 1 document(s)" in stats_res.output

    dt_res = await registry.get("current_datetime").execute({}, ctx)
    assert dt_res.success is True
    assert "UTC" in dt_res.output

    # Multi-turn AgentToolExecutor calls calculator then returns final answer
    step = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        step["count"] += 1
        if step["count"] == 1:
            payload = '{"tool": "calculator", "arguments": {"expression": "1200 / 4"}}'
            return httpx.Response(
                200,
                json={"message": {"content": f"<tool_call>{payload}</tool_call>"}},
            )
        body = json.loads(request.content.decode())
        assert "1200 / 4 = 300" in body["messages"][-1]["content"]
        return httpx.Response(200, json={"message": {"content": "The quarterly budget is $300."}})

    gateway = LLMGateway(
        settings=Settings(
            SECRET_KEY="test-secret-key-at-least-32-chars-long",
            DATABASE_URL="sqlite+pysqlite:///:memory:",
            MINIO_ACCESS_KEY="k",
            MINIO_SECRET_KEY="s",
            OPTIONAL_AI_PROVIDER="ollama",
        )
    )
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))

    executor = AgentToolExecutor(llm_gateway=gateway, tool_registry=registry)
    res = await executor.execute(
        user_message="Divide 1200 across 4 quarters.",
        custom_system_prompt="Be concise.",
        enabled_tools=["calculator"],
        ctx=ctx,
    )
    assert res.content == "The quarterly budget is $300."
    assert len(res.tool_calls) == 1
    assert res.tool_calls[0].tool == "calculator"
    assert res.tool_calls[0].success is True
