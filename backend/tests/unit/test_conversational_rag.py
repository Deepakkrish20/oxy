"""Unit tests for conversational intent routing, multi-turn history, and threshold RAG."""

import json
import uuid

import httpx

from app.core.config import Settings
from app.db.models import Message
from app.schemas.rag import DocumentChunkDTO, RetrievalQueryDTO, RetrievedChunkDTO
from app.services.llm import LLMGateway, OllamaLLMProvider
from app.services.llm.base import ChatMessage
from app.services.rag import (
    ConversationHistoryBuilder,
    ConversationIntentRouter,
    RAGOrchestrator,
    RetrievalPermissions,
    RetrievalServiceInterface,
)


class SpyRetrievalService(RetrievalServiceInterface):
    def __init__(self, results: list[RetrievedChunkDTO]) -> None:
        self._results = results
        self.call_count = 0

    async def retrieve(self, query: RetrievalQueryDTO) -> list[RetrievedChunkDTO]:
        self.call_count += 1
        return self._results


def _capturing_gateway(captured_bodies: list[dict], reply: str = "You're welcome!") -> LLMGateway:
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode())
        captured_bodies.append(body)
        if body.get("stream"):
            ndjson = json.dumps({"message": {"content": reply}}) + "\n"
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "message": {"content": reply},
                "prompt_eval_count": 12,
                "eval_count": 6,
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


def test_intent_router_separates_small_talk_from_knowledge_queries() -> None:
    router = ConversationIntentRouter()

    for casual in (
        "hey",
        "Hey!",
        "hello",
        "good morning",
        "thanks",
        "enough thank you",
        "that's enough, thank you!",
        "ok thanks",
        "bye",
        "how are you?",
    ):
        assert router.classify_intent(casual) == "conversational", casual

    for query in (
        "What is the home-office equipment stipend?",
        "Hi, what is the remote work policy?",
        "Thanks, can you explain the parental leave rules?",
        "Explain IT security SLA",
        "Show me the onboarding checklist",
        "How much time off do employees get?",
    ):
        assert router.classify_intent(query) == "knowledge_query", query


def test_history_builder_respects_turn_and_char_limits() -> None:
    builder = ConversationHistoryBuilder(max_messages=4, max_chars=40)
    org_id = uuid.uuid4()
    conv_id = uuid.uuid4()
    records = [
        Message(
            organization_id=org_id,
            conversation_id=conv_id,
            role="user",
            content="Old turn one",
            sequence_number=1,
        ),
        Message(
            organization_id=org_id,
            conversation_id=conv_id,
            role="assistant",
            content="Old reply one",
            sequence_number=2,
        ),
        Message(
            organization_id=org_id,
            conversation_id=conv_id,
            role="user",
            content="Recent question",
            sequence_number=3,
        ),
        Message(
            organization_id=org_id,
            conversation_id=conv_id,
            role="assistant",
            content="Recent answer",
            sequence_number=4,
        ),
    ]

    built = builder.build(records)
    assert built == [
        ChatMessage(role="user", content="Recent question"),
        ChatMessage(role="assistant", content="Recent answer"),
    ]


async def test_rag_orchestrator_skips_retrieval_for_conversational_closings() -> None:
    org_id = uuid.uuid4()
    kb_id = uuid.uuid4()
    doc_id = uuid.uuid4()
    spy_retrieval = SpyRetrievalService(
        [
            RetrievedChunkDTO(
                chunk=DocumentChunkDTO(
                    document_id=doc_id,
                    organization_id=org_id,
                    knowledge_base_id=kb_id,
                    chunk_index=0,
                    content="NovaTech Handbook vacation policy.",
                ),
                score=0.45,
            )
        ]
    )
    captured_bodies: list[dict] = []
    orchestrator = RAGOrchestrator(
        retrieval_service=spy_retrieval,
        llm_gateway=_capturing_gateway(captured_bodies, reply="You're welcome! Happy to help."),
    )
    history = [
        ChatMessage(role="user", content="What is the vacation policy?"),
        ChatMessage(role="assistant", content="You get 20 paid vacation days [Source 1]."),
    ]

    # Non-streaming closing skips retrieval and includes prior history
    resp = await orchestrator.answer_query(
        query=RetrievalQueryDTO(organization_id=org_id, query="enough thank you"),
        permissions=RetrievalPermissions(organization_id=org_id),
        allow_ungrounded_fallback=False,
        history=history,
    )
    assert spy_retrieval.call_count == 0
    assert resp.grounded is False
    assert resp.citations == []
    assert resp.answer.content == "You're welcome! Happy to help."
    assert len(captured_bodies[0]["messages"]) == 4  # system + 2 history + user

    # Streaming greeting also skips retrieval
    citations, grounded, stream_iter = await orchestrator.stream_answer(
        query=RetrievalQueryDTO(organization_id=org_id, query="hey"),
        permissions=RetrievalPermissions(organization_id=org_id),
        history=history,
    )
    tokens = [tok async for tok in stream_iter]
    assert spy_retrieval.call_count == 0
    assert grounded is False
    assert citations == []
    assert tokens == ["You're welcome! Happy to help."]
