"""Permission-aware workspace knowledge base & indexed document catalog service."""

from dataclasses import dataclass, field
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import Document, DocumentChunk, KnowledgeBase
from app.schemas.chat import ChatCitation
from app.services.rag.permissions import RetrievalPermissions
from app.services.rag.source_metadata import derive_source_type


@dataclass(frozen=True)
class WorkspaceInventoryResult:
    """Structured inventory context and grounded citations for workspace catalog queries."""

    context_text: str
    fallback_summary: str
    citations: list[ChatCitation] = field(default_factory=list)
    document_count: int = 0
    knowledge_base_count: int = 0


class WorkspaceCatalogService:
    """Builds a tenant- and permission-scoped catalog of indexed documents and knowledge bases."""

    def __init__(self, db: Session) -> None:
        self._db = db

    @staticmethod
    def _resolve_kb_scope(
        requested_kb_ids: list[UUID],
        permissions: RetrievalPermissions,
    ) -> list[UUID] | None:
        """Return permitted KB UUIDs, None for all-org access, or [] when blocked."""
        allowed = permissions.allowed_knowledge_base_ids
        if allowed is not None and len(allowed) == 0:
            return []

        if requested_kb_ids:
            if allowed is not None:
                allowed_set = set(allowed)
                return [kb_id for kb_id in requested_kb_ids if kb_id in allowed_set]
            return list(dict.fromkeys(requested_kb_ids))

        return list(allowed) if allowed is not None else None

    def build_inventory(
        self,
        *,
        organization_id: UUID,
        permissions: RetrievalPermissions,
        requested_kb_ids: list[UUID] | None = None,
        limit: int = 25,
    ) -> WorkspaceInventoryResult:
        """Query permitted knowledge bases, documents, live chunk counts, and opening snippets."""
        kb_scope = self._resolve_kb_scope(requested_kb_ids or [], permissions)
        if kb_scope is not None and len(kb_scope) == 0:
            return WorkspaceInventoryResult(
                context_text="",
                fallback_summary=(
                    "No permitted knowledge bases or documents are currently available."
                ),
                citations=[],
                document_count=0,
                knowledge_base_count=0,
            )

        kb_stmt = select(KnowledgeBase).where(KnowledgeBase.organization_id == organization_id)
        doc_stmt = select(Document).where(
            Document.organization_id == organization_id,
            Document.is_hidden.is_(False),
        )
        if kb_scope is not None:
            kb_stmt = kb_stmt.where(KnowledgeBase.id.in_(kb_scope))
            doc_stmt = doc_stmt.where(Document.knowledge_base_id.in_(kb_scope))

        kbs = list(
            self._db.execute(kb_stmt.order_by(KnowledgeBase.name.asc())).scalars().all()
        )
        docs = list(
            self._db.execute(doc_stmt.order_by(Document.updated_at.desc()).limit(limit))
            .scalars()
            .all()
        )

        kb_name_by_id = {kb.id: kb.name for kb in kbs}
        doc_ids = [doc.id for doc in docs]

        chunk_counts: dict[UUID, int] = {}
        first_snippets: dict[UUID, str] = {}
        if doc_ids:
            count_rows = self._db.execute(
                select(DocumentChunk.document_id, func.count(DocumentChunk.id))
                .where(
                    DocumentChunk.organization_id == organization_id,
                    DocumentChunk.document_id.in_(doc_ids),
                )
                .group_by(DocumentChunk.document_id)
            ).all()
            chunk_counts = {doc_id: int(cnt) for doc_id, cnt in count_rows}

            snippet_rows = self._db.execute(
                select(DocumentChunk.document_id, DocumentChunk.content)
                .where(
                    DocumentChunk.organization_id == organization_id,
                    DocumentChunk.document_id.in_(doc_ids),
                    DocumentChunk.chunk_index == 0,
                )
            ).all()
            for doc_id, raw_content in snippet_rows:
                cleaned = " ".join(str(raw_content or "").split())
                if cleaned:
                    first_snippets[doc_id] = cleaned[:220] + ("..." if len(cleaned) > 220 else "")

        if not docs and not kbs:
            return WorkspaceInventoryResult(
                context_text="",
                fallback_summary=(
                    "There are currently no indexed documents or knowledge bases in this workspace."
                ),
                citations=[],
                document_count=0,
                knowledge_base_count=0,
            )

        context_lines: list[str] = [
            f"Workspace Knowledge Bases ({len(kbs)}): "
            + (", ".join(kb.name for kb in kbs) if kbs else "None"),
            f"Visible Documents ({len(docs)}):",
        ]
        fallback_lines: list[str] = [
            f"Here are the **{len(docs)}** document(s) currently available across "
            f"**{len(kbs)}** knowledge base(s):",
            "",
        ]
        citations: list[ChatCitation] = []

        for idx, doc in enumerate(docs, start=1):
            kb_name = kb_name_by_id.get(doc.knowledge_base_id, "Workspace KB")
            live_chunks = max(int(doc.chunk_count or 0), chunk_counts.get(doc.id, 0))
            source_type, source_url = derive_source_type(
                content_type=doc.content_type,
                title=doc.title,
                external_source_id=doc.external_source_id,
            )
            preview = first_snippets.get(doc.id, "")
            preview_note = f" — Preview: {preview}" if preview else ""
            context_lines.append(
                f"{idx}. Title: {doc.title} | Knowledge Base: {kb_name} | Status: {doc.status} "
                f"| Chunks: {live_chunks} | Type: {source_type}{preview_note}"
            )
            fallback_lines.append(
                f"- **{doc.title}** (`{doc.status}`, {live_chunks} indexed chunk(s)) "
                f"— in *{kb_name}*" + (f"\n  _{preview}_" if preview else "")
            )
            if len(citations) < 10:
                snippet = preview or f"Document status: {doc.status} ({live_chunks} indexed chunks)"
                citations.append(
                    ChatCitation(
                        document_id=doc.id,
                        document_title=doc.title,
                        knowledge_base_id=doc.knowledge_base_id,
                        chunk_index=0,
                        score=1.0,
                        snippet=snippet,
                        content_type=doc.content_type,
                        source_type=source_type,
                        source_url=source_url,
                    )
                )

        if not docs:
            fallback_lines = [
                f"Found **{len(kbs)}** knowledge base(s) ({', '.join(kb.name for kb in kbs)}), "
                "but no visible documents have been uploaded yet."
            ]

        return WorkspaceInventoryResult(
            context_text="\n".join(context_lines),
            fallback_summary="\n".join(fallback_lines),
            citations=citations,
            document_count=len(docs),
            knowledge_base_count=len(kbs),
        )
