"""Standalone permission-aware hybrid + reranked faceted document search service."""

import re
from collections import Counter
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.db.models import (
    ConnectorConfig,
    Document,
    DocumentSet,
    DocumentSetConnector,
    DocumentSetKnowledgeBase,
    KnowledgeBase,
)
from app.schemas.rag import RetrievalQueryDTO, RetrievedChunkDTO
from app.schemas.search import (
    SemanticSearchRequest,
    SemanticSearchResponse,
    SemanticSearchResultItem,
)
from app.services.rag.orchestrator import RetrievalService
from app.services.rag.permissions import RetrievalPermissions
from app.services.rag.source_metadata import derive_source_type

_TOKEN_RE = re.compile(r"[a-z0-9]{3,}", re.IGNORECASE)
_TIME_WINDOWS: dict[str, timedelta] = {
    "day": timedelta(days=1),
    "week": timedelta(days=7),
    "month": timedelta(days=30),
    "year": timedelta(days=365),
}
_SYNONYM_HINTS: dict[str, str] = {
    "pto": "paid time off vacation leave",
    "vacation": "pto leave holiday policy",
    "stipend": "allowance reimbursement benefit",
    "mfa": "two factor authentication security",
    "onboarding": "new hire setup handbook",
    "expense": "reimbursement travel receipt",
}


class DocumentSearchService:
    """Exposes hybrid vector+keyword retrieval, query expansion, and facets per tenant."""

    def __init__(
        self,
        db: Session,
        retrieval_service: RetrievalService,
        settings: Settings | None = None,
    ) -> None:
        self._db = db
        self._retrieval = retrieval_service
        self._settings = settings or get_settings()

    def _load_document_metadata(
        self, organization_id: UUID, document_ids: list[UUID]
    ) -> tuple[dict[UUID, Document], dict[UUID, str]]:
        if not document_ids:
            return {}, {}
        docs = list(
            self._db.execute(
                select(Document).where(
                    Document.organization_id == organization_id,
                    Document.id.in_(document_ids),
                )
            )
            .scalars()
            .all()
        )
        kb_ids = list({d.knowledge_base_id for d in docs})
        kb_rows = (
            self._db.execute(
                select(KnowledgeBase.id, KnowledgeBase.name).where(
                    KnowledgeBase.organization_id == organization_id,
                    KnowledgeBase.id.in_(kb_ids),
                )
            ).all()
            if kb_ids
            else []
        )
        return {d.id: d for d in docs}, {kb_id: name for kb_id, name in kb_rows}

    @staticmethod
    def _expand_query_variants(query_text: str) -> list[str]:
        tokens = _TOKEN_RE.findall(query_text.lower())
        extras: list[str] = []
        for tok in tokens:
            hint = _SYNONYM_HINTS.get(tok)
            if hint:
                extras.append(hint)
        if not extras:
            return []
        return [f"{query_text} {' '.join(extras[:2])}"]

    @staticmethod
    def _extract_highlights(content: str, query_text: str) -> list[str]:
        terms = list(dict.fromkeys(_TOKEN_RE.findall(query_text.lower())))
        if not terms or not content:
            return []
        matched: list[str] = []
        for term in terms:
            if term in content.lower():
                matched.append(term)
            if len(matched) >= 6:
                break
        return matched

    def _resolve_document_set_kb_ids(
        self, organization_id: UUID, document_set_ids: list[UUID]
    ) -> list[UUID]:
        if not document_set_ids:
            return []
        owned_sets = list(
            self._db.execute(
                select(DocumentSet.id).where(
                    DocumentSet.organization_id == organization_id,
                    DocumentSet.id.in_(document_set_ids),
                )
            )
            .scalars()
            .all()
        )
        if not owned_sets:
            return []

        kb_ids = set(
            self._db.execute(
                select(DocumentSetKnowledgeBase.knowledge_base_id).where(
                    DocumentSetKnowledgeBase.document_set_id.in_(owned_sets)
                )
            )
            .scalars()
            .all()
        )
        conn_ids = list(
            self._db.execute(
                select(DocumentSetConnector.connector_config_id).where(
                    DocumentSetConnector.document_set_id.in_(owned_sets)
                )
            )
            .scalars()
            .all()
        )
        if conn_ids:
            conn_kbs = (
                self._db.execute(
                    select(ConnectorConfig.knowledge_base_id).where(
                        ConnectorConfig.organization_id == organization_id,
                        ConnectorConfig.id.in_(conn_ids),
                    )
                )
                .scalars()
                .all()
            )
            kb_ids.update(conn_kbs)
        return list(kb_ids)

    async def search(
        self, tenant: TenantContext, payload: SemanticSearchRequest
    ) -> SemanticSearchResponse:
        """Execute permission-filtered retrieval with optional expansion, facets, and rerank."""
        expanded_queries = (
            self._expand_query_variants(payload.query) if payload.expand_query else []
        )
        has_facet_filter = bool(
            payload.source_types or payload.time_range != "all" or payload.hidden_only
        )
        candidate_top_k = min(50, payload.top_k * 3 if has_facet_filter else payload.top_k)

        effective_kb_ids = list(payload.knowledge_base_ids)
        if payload.document_set_ids:
            set_kb_ids = self._resolve_document_set_kb_ids(
                tenant.organization_id, payload.document_set_ids
            )
            if not set_kb_ids:
                return SemanticSearchResponse(
                    query=payload.query,
                    expanded_queries=expanded_queries,
                    mode=payload.mode,
                    reranked=payload.use_reranker,
                    total=0,
                    source_counts={},
                    embedding_provider=self._settings.EMBEDDING_PROVIDER,
                    embedding_model=self._settings.EMBEDDING_MODEL_NAME,
                    items=[],
                )
            if effective_kb_ids:
                overlap = [kb for kb in effective_kb_ids if kb in set(set_kb_ids)]
                if not overlap:
                    return SemanticSearchResponse(
                        query=payload.query,
                        expanded_queries=expanded_queries,
                        mode=payload.mode,
                        reranked=payload.use_reranker,
                        total=0,
                        source_counts={},
                        embedding_provider=self._settings.EMBEDDING_PROVIDER,
                        embedding_model=self._settings.EMBEDDING_MODEL_NAME,
                        items=[],
                    )
                effective_kb_ids = overlap
            else:
                effective_kb_ids = set_kb_ids

        query_dto = RetrievalQueryDTO(
            organization_id=tenant.organization_id,
            knowledge_base_ids=effective_kb_ids,
            query=payload.query,
            top_k=candidate_top_k,
            min_score=payload.min_score,
            metadata_filters=payload.metadata_filters,
            include_hidden=payload.include_hidden or payload.hidden_only,
        )
        permissions = RetrievalPermissions(
            organization_id=tenant.organization_id,
            allowed_knowledge_base_ids=tenant.allowed_knowledge_base_ids,
        )

        hits = await self._retrieval.retrieve_with_permissions(
            query_dto,
            permissions,
            mode=payload.mode,
            use_reranker=payload.use_reranker,
        )

        if expanded_queries:
            seen_keys = {(h.chunk.document_id, h.chunk.chunk_index) for h in hits}
            merged: list[RetrievedChunkDTO] = list(hits)
            for exp_q in expanded_queries:
                exp_dto = query_dto.model_copy(update={"query": exp_q})
                exp_hits = await self._retrieval.retrieve_with_permissions(
                    exp_dto,
                    permissions,
                    mode=payload.mode,
                    use_reranker=payload.use_reranker,
                )
                for h in exp_hits:
                    key = (h.chunk.document_id, h.chunk.chunk_index)
                    if key not in seen_keys:
                        seen_keys.add(key)
                        merged.append(h)
            hits = sorted(merged, key=lambda item: item.score, reverse=True)

        doc_ids = list({hit.chunk.document_id for hit in hits})
        docs_by_id, kbs_by_id = self._load_document_metadata(tenant.organization_id, doc_ids)

        cutoff: datetime | None = None
        if payload.time_range in _TIME_WINDOWS:
            cutoff = datetime.now(UTC) - _TIME_WINDOWS[payload.time_range]

        source_counts: Counter[str] = Counter()
        selected_types = {st.strip().lower() for st in payload.source_types if st.strip()}
        filtered_items: list[SemanticSearchResultItem] = []

        for hit in hits:
            doc = docs_by_id.get(hit.chunk.document_id)
            doc_is_hidden = bool(getattr(doc, "is_hidden", False)) if doc else False
            if payload.hidden_only and not doc_is_hidden:
                continue
            if doc is not None:
                source_type, source_url = derive_source_type(
                    content_type=doc.content_type,
                    title=doc.title,
                    external_source_id=doc.external_source_id,
                )
                doc_updated_at = doc.updated_at
                if cutoff is not None and doc_updated_at is not None:
                    normalized_dt = (
                        doc_updated_at
                        if doc_updated_at.tzinfo is not None
                        else doc_updated_at.replace(tzinfo=UTC)
                    )
                    if normalized_dt < cutoff:
                        continue
            else:
                source_type, source_url = "file", None
                doc_updated_at = None

            source_counts[source_type] += 1
            if selected_types and source_type not in selected_types:
                continue

            filtered_items.append(
                SemanticSearchResultItem(
                    document_id=hit.chunk.document_id,
                    document_title=doc.title if doc else None,
                    knowledge_base_id=hit.chunk.knowledge_base_id,
                    knowledge_base_name=kbs_by_id.get(hit.chunk.knowledge_base_id),
                    content_type=doc.content_type if doc else None,
                    source_type=source_type,
                    source_url=source_url,
                    updated_at=doc_updated_at,
                    chunk_index=hit.chunk.chunk_index,
                    score=hit.score,
                    boost=int(getattr(doc, "boost", 0) or 0) if doc else 0,
                    is_hidden=doc_is_hidden,
                    content=hit.chunk.content,
                    highlights=self._extract_highlights(hit.chunk.content, payload.query),
                    metadata=hit.chunk.metadata,
                )
            )
            if len(filtered_items) >= payload.top_k:
                break

        return SemanticSearchResponse(
            query=payload.query,
            expanded_queries=expanded_queries,
            mode=payload.mode,
            reranked=payload.use_reranker,
            total=len(filtered_items),
            source_counts=dict(source_counts),
            embedding_provider=self._settings.EMBEDDING_PROVIDER,
            embedding_model=self._settings.EMBEDDING_MODEL_NAME,
            items=filtered_items,
        )
