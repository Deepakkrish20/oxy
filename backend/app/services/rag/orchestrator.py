"""RAG orchestration combining permission-aware retrieval, context, and LLMGateway."""

from collections.abc import AsyncIterator
from dataclasses import dataclass, field

from app.schemas.chat import ChatCitation
from app.schemas.rag import RetrievalQueryDTO, RetrievedChunkDTO
from app.services.embeddings.service import EmbeddingService
from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.gateway import LLMGateway
from app.services.rag.catalog import WorkspaceInventoryResult
from app.services.rag.context import ConstructedContext, ContextBuilder
from app.services.rag.hybrid_search import HybridSearchService, SearchMode
from app.services.rag.intent import ConversationIntentRouter
from app.services.rag.interfaces import RetrievalServiceInterface, VectorSearchInterface
from app.services.rag.permissions import RetrievalPermissions, apply_permission_filters
from app.services.rag.reranker import CrossSignalReranker, RerankerInterface
from app.services.rag.vector_store import PgVectorSearchService

EMPTY_RETRIEVAL_MESSAGE = (
    "I could not find any supporting documents in your permitted knowledge bases to answer this "
    "question."
)


@dataclass(frozen=True)
class RAGResponse:
    """Grounded (or explicitly ungrounded) RAG answer paired with exact source citations."""

    answer: LLMResponse
    sources: list[RetrievedChunkDTO] = field(default_factory=list)
    citations: list[ChatCitation] = field(default_factory=list)
    grounded: bool = False


class RetrievalService(RetrievalServiceInterface):
    """Default retrieval service wiring EmbeddingService, Hybrid/Vector Search, and Reranker."""

    def __init__(
        self,
        embedding_service: EmbeddingService,
        vector_search: VectorSearchInterface,
        reranker: RerankerInterface | None = None,
    ) -> None:
        self._embedding_service = embedding_service
        self._vector_search = vector_search
        self._reranker = reranker or CrossSignalReranker()
        self._hybrid = (
            HybridSearchService(embedding_service, vector_search)
            if isinstance(vector_search, PgVectorSearchService)
            else None
        )

    async def retrieve(
        self,
        query: RetrievalQueryDTO,
        mode: SearchMode = "hybrid",
        use_reranker: bool = True,
    ) -> list[RetrievedChunkDTO]:
        if self._hybrid is not None:
            hits = await self._hybrid.search(query, mode=mode)
        else:
            vectors = await self._embedding_service.generate_embeddings([query.query])
            if not vectors:
                return []
            hits = await self._vector_search.similarity_search(vectors[0], query)

        if use_reranker and hits:
            return await self._reranker.rerank(query.query, hits, top_k=query.top_k)
        return hits[: query.top_k]

    async def retrieve_with_permissions(
        self,
        query: RetrievalQueryDTO,
        permissions: RetrievalPermissions,
        mode: SearchMode = "hybrid",
        use_reranker: bool = True,
    ) -> list[RetrievedChunkDTO]:
        """Enforce mandatory tenant/KB/metadata permissions before hybrid retrieval & rerank."""
        scoped_query = apply_permission_filters(query, permissions)
        if scoped_query is None:
            return []
        return await self.retrieve(scoped_query, mode=mode, use_reranker=use_reranker)


class RAGOrchestrator:
    """Coordinates permission-aware retrieval, context ranking, and provider-independent LLM."""

    def __init__(
        self,
        retrieval_service: RetrievalServiceInterface,
        llm_gateway: LLMGateway,
        context_builder: ContextBuilder | None = None,
        intent_router: ConversationIntentRouter | None = None,
    ) -> None:
        self._retrieval_service = retrieval_service
        self._llm_gateway = llm_gateway
        self._context_builder = context_builder or ContextBuilder()
        self._intent_router = intent_router or ConversationIntentRouter()

    @staticmethod
    def _build_conversational_messages(
        query_text: str,
        history: list[ChatMessage] | None = None,
        custom_system_prompt: str | None = None,
    ) -> list[ChatMessage]:
        persona = custom_system_prompt.strip() if custom_system_prompt else ""
        base_rule = (
            "You are a helpful, polite enterprise AI assistant. Respond naturally and concisely "
            "to greetings, thanks, or closings without citing or inventing documents."
        )
        system_prompt = f"{persona}\n\n{base_rule}" if persona else base_rule
        return [
            ChatMessage(role="system", content=system_prompt),
            *(history or []),
            ChatMessage(role="user", content=query_text),
        ]

    @staticmethod
    def _build_inventory_messages(
        query_text: str,
        inventory_context: str,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
    ) -> list[ChatMessage]:
        persona = custom_system_prompt.strip() if custom_system_prompt else ""
        inventory_rule = (
            "You are an enterprise knowledge assistant. Use ONLY the Workspace Document Catalog "
            "below to list every permitted knowledge base, indexed document title, status, chunk "
            "count, and preview summary clearly for the user. Never claim you lack document "
            "information when items are listed in the catalog."
        )
        system_prompt = f"{persona}\n\n{inventory_rule}" if persona else inventory_rule
        user_prompt = f"[Workspace Document Catalog]\n{inventory_context}\n\nQuestion: {query_text}"
        return [
            ChatMessage(role="system", content=system_prompt),
            *(history or []),
            ChatMessage(role="user", content=user_prompt),
        ]

    @staticmethod
    def _build_messages(
        query_text: str,
        context_text: str,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
    ) -> list[ChatMessage]:
        persona = custom_system_prompt.strip() if custom_system_prompt else ""
        if context_text:
            grounding_rule = (
                "You are an enterprise knowledge assistant. Use the provided [Source N] context to "
                "answer questions accurately and cite supporting sources inline like [Source 1]. "
                "If the context does not contain enough information, state that clearly without "
                "guessing. If the user is simply greeting or thanking you, respond politely."
            )
            system_prompt = f"{persona}\n\n{grounding_rule}" if persona else grounding_rule
            user_prompt = f"Context:\n{context_text}\n\nQuestion: {query_text}"
        else:
            fallback_rule = (
                "You are an enterprise knowledge assistant. No knowledge base documents matched or "
                "were required for this message. Answer naturally as general ungrounded assistance "
                "and never claim or fabricate document citations."
            )
            system_prompt = f"{persona}\n\n{fallback_rule}" if persona else fallback_rule
            user_prompt = query_text

        return [
            ChatMessage(role="system", content=system_prompt),
            *(history or []),
            ChatMessage(role="user", content=user_prompt),
        ]

    @property
    def llm_gateway(self) -> LLMGateway:
        return self._llm_gateway

    @property
    def retrieval_service(self) -> RetrievalServiceInterface:
        return self._retrieval_service

    def classify_intent(self, text: str) -> str:
        return self._intent_router.classify_intent(text)

    async def prepare_context(
        self,
        query: RetrievalQueryDTO,
        permissions: RetrievalPermissions,
    ) -> ConstructedContext:
        return await self._retrieve_and_build(query, permissions)

    async def _retrieve_and_build(
        self,
        query: RetrievalQueryDTO,
        permissions: RetrievalPermissions,
    ) -> ConstructedContext:
        if isinstance(self._retrieval_service, RetrievalService):
            raw_chunks = await self._retrieval_service.retrieve_with_permissions(query, permissions)
        else:
            scoped_query = apply_permission_filters(query, permissions)
            if scoped_query is None:
                raw_chunks = []
            else:
                raw_chunks = await self._retrieval_service.retrieve(scoped_query)

        return self._context_builder.build(raw_chunks, min_score=query.min_score)

    async def answer_query(
        self,
        query: RetrievalQueryDTO,
        permissions: RetrievalPermissions,
        provider_name: str | None = None,
        model: str | None = None,
        allow_ungrounded_fallback: bool = False,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
        temperature: float = 0.2,
    ) -> RAGResponse:
        """Execute conversational or permission-aware RAG; never fabricates sources."""
        if self._intent_router.classify_intent(query.query) == "conversational":
            conversational_reply = await self._llm_gateway.complete(
                messages=self._build_conversational_messages(
                    query.query, history=history, custom_system_prompt=custom_system_prompt
                ),
                provider_name=provider_name,
                model=model,
                temperature=temperature,
            )
            return RAGResponse(
                answer=conversational_reply,
                sources=[],
                citations=[],
                grounded=False,
            )

        constructed = await self._retrieve_and_build(query, permissions)

        if not constructed.selected_chunks:
            if not allow_ungrounded_fallback:
                return RAGResponse(
                    answer=LLMResponse(
                        content=EMPTY_RETRIEVAL_MESSAGE,
                        model="none",
                        provider="none",
                        usage={},
                        raw_metadata={"reason": "no_supporting_context"},
                    ),
                    sources=[],
                    citations=[],
                    grounded=False,
                )

            ungrounded_response = await self._llm_gateway.complete(
                messages=self._build_messages(
                    query.query, "", custom_system_prompt, history=history
                ),
                provider_name=provider_name,
                model=model,
                temperature=temperature,
            )
            return RAGResponse(
                answer=ungrounded_response,
                sources=[],
                citations=[],
                grounded=False,
            )

        llm_response = await self._llm_gateway.complete(
            messages=self._build_messages(
                query.query, constructed.context_text, custom_system_prompt, history=history
            ),
            provider_name=provider_name,
            model=model,
            temperature=temperature,
        )
        return RAGResponse(
            answer=llm_response,
            sources=constructed.selected_chunks,
            citations=constructed.citations,
            grounded=True,
        )

    async def stream_answer(
        self,
        query: RetrievalQueryDTO,
        permissions: RetrievalPermissions,
        provider_name: str | None = None,
        model: str | None = None,
        allow_ungrounded_fallback: bool = False,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
        temperature: float = 0.2,
    ) -> tuple[list[ChatCitation], bool, AsyncIterator[str]]:
        """Prepare permission-scoped citations and return an async token iterator."""
        if self._intent_router.classify_intent(query.query) == "conversational":
            conversational_stream = self._llm_gateway.stream(
                messages=self._build_conversational_messages(
                    query.query, history=history, custom_system_prompt=custom_system_prompt
                ),
                provider_name=provider_name,
                model=model,
                temperature=temperature,
            )
            return [], False, conversational_stream

        constructed = await self._retrieve_and_build(query, permissions)

        if not constructed.selected_chunks:
            if not allow_ungrounded_fallback:

                async def _empty_stream() -> AsyncIterator[str]:
                    yield EMPTY_RETRIEVAL_MESSAGE

                return [], False, _empty_stream()

            fallback_stream = self._llm_gateway.stream(
                messages=self._build_messages(
                    query.query, "", custom_system_prompt, history=history
                ),
                provider_name=provider_name,
                model=model,
                temperature=temperature,
            )
            return [], False, fallback_stream

        messages = self._build_messages(
            query.query, constructed.context_text, custom_system_prompt, history=history
        )
        token_stream = self._llm_gateway.stream(
            messages=messages,
            provider_name=provider_name,
            model=model,
            temperature=temperature,
        )
        return constructed.citations, True, token_stream

    async def answer_inventory_query(
        self,
        *,
        query_text: str,
        inventory: WorkspaceInventoryResult,
        provider_name: str | None = None,
        model: str | None = None,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
        temperature: float = 0.2,
    ) -> RAGResponse:
        """Answer catalog/inventory queries cleanly using verified workspace metadata."""
        if inventory.document_count == 0:
            return RAGResponse(
                answer=LLMResponse(
                    content=inventory.fallback_summary,
                    model="catalog",
                    provider="system",
                    usage={},
                ),
                sources=[],
                citations=[],
                grounded=False,
            )

        try:
            llm_response = await self._llm_gateway.complete(
                messages=self._build_inventory_messages(
                    query_text,
                    inventory.context_text,
                    custom_system_prompt=custom_system_prompt,
                    history=history,
                ),
                provider_name=provider_name,
                model=model,
                temperature=temperature,
            )
        except Exception:
            llm_response = LLMResponse(
                content=inventory.fallback_summary,
                model="catalog",
                provider="system",
                usage={},
            )

        return RAGResponse(
            answer=llm_response,
            sources=[],
            citations=inventory.citations,
            grounded=True,
        )

    async def stream_inventory_answer(
        self,
        *,
        query_text: str,
        inventory: WorkspaceInventoryResult,
        provider_name: str | None = None,
        model: str | None = None,
        custom_system_prompt: str | None = None,
        history: list[ChatMessage] | None = None,
        temperature: float = 0.2,
    ) -> tuple[list[ChatCitation], bool, AsyncIterator[str]]:
        """Stream a verified catalog/inventory answer cleanly with grounded citations."""
        if inventory.document_count == 0:

            async def _empty_inventory() -> AsyncIterator[str]:
                yield inventory.fallback_summary

            return [], False, _empty_inventory()

        messages = self._build_inventory_messages(
            query_text,
            inventory.context_text,
            custom_system_prompt=custom_system_prompt,
            history=history,
        )

        async def _stream_with_fallback() -> AsyncIterator[str]:
            try:
                async for token in self._llm_gateway.stream(
                    messages=messages,
                    provider_name=provider_name,
                    model=model,
                    temperature=temperature,
                ):
                    yield token
            except Exception:
                yield inventory.fallback_summary

        return inventory.citations, True, _stream_with_fallback()
