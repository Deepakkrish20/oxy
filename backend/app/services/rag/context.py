"""Chunk ranking, deduplication, context budget enforcement, and citation extraction."""

from dataclasses import dataclass

from app.schemas.chat import ChatCitation
from app.schemas.rag import RetrievedChunkDTO


@dataclass(frozen=True)
class ConstructedContext:
    """Ranked chunks formatted into a prompt context block with matching citations."""

    context_text: str
    selected_chunks: list[RetrievedChunkDTO]
    citations: list[ChatCitation]


class ContextBuilder:
    """Ranks retrieved chunks, enforces token/char budgets, and builds honest citations."""

    def __init__(
        self,
        max_chunks: int = 5,
        max_context_chars: int = 12000,
        snippet_chars: int = 280,
    ) -> None:
        self._max_chunks = max_chunks
        self._max_context_chars = max_context_chars
        self._snippet_chars = snippet_chars

    def select_and_rank(
        self,
        candidates: list[RetrievedChunkDTO],
        min_score: float | None = None,
    ) -> list[RetrievedChunkDTO]:
        """Deduplicate by (document_id, chunk_index), filter by score, and rank descending."""
        best_by_key: dict[tuple[str, int], RetrievedChunkDTO] = {}
        for item in candidates:
            if min_score is not None and item.score < min_score:
                continue
            key = (str(item.chunk.document_id), item.chunk.chunk_index)
            existing = best_by_key.get(key)
            if existing is None or item.score > existing.score:
                best_by_key[key] = item

        ranked = sorted(
            best_by_key.values(),
            key=lambda item: (-item.score, str(item.chunk.document_id), item.chunk.chunk_index),
        )

        selected: list[RetrievedChunkDTO] = []
        used_chars = 0
        for item in ranked:
            if len(selected) >= self._max_chunks:
                break
            chunk_len = len(item.chunk.content)
            if selected and (used_chars + chunk_len > self._max_context_chars):
                break
            selected.append(item)
            used_chars += chunk_len

        return selected

    def build(
        self,
        candidates: list[RetrievedChunkDTO],
        min_score: float | None = None,
    ) -> ConstructedContext:
        """Build formatted context text and exact ChatCitation objects from selected chunks."""
        selected = self.select_and_rank(candidates, min_score=min_score)
        if not selected:
            return ConstructedContext(context_text="", selected_chunks=[], citations=[])

        sections: list[str] = []
        citations: list[ChatCitation] = []
        for idx, item in enumerate(selected, start=1):
            meta = item.chunk.metadata or {}
            source_title = meta.get("document_title") or meta.get("title") or meta.get("source")
            raw_url = meta.get("source_url") or meta.get("url")
            source_url = str(raw_url) if raw_url else None
            is_http = bool(source_url and source_url.startswith(("http://", "https://")))
            source_type = str(meta.get("source_type") or ("web" if is_http else "file"))
            prompt_label = source_title or str(item.chunk.document_id)
            sections.append(
                f"[Source {idx} | file={prompt_label} | chunk={item.chunk.chunk_index}]\n"
                f"{item.chunk.content}"
            )
            snippet = item.chunk.content.strip()
            if len(snippet) > self._snippet_chars:
                snippet = f"{snippet[: self._snippet_chars - 3].rstrip()}..."
            citations.append(
                ChatCitation(
                    document_id=item.chunk.document_id,
                    knowledge_base_id=item.chunk.knowledge_base_id,
                    chunk_index=item.chunk.chunk_index,
                    score=item.score,
                    snippet=snippet,
                    document_title=str(source_title) if source_title else None,
                    content_type=str(meta["content_type"]) if meta.get("content_type") else None,
                    source_type=source_type,
                    source_url=source_url,
                )
            )

        return ConstructedContext(
            context_text="\n\n".join(sections),
            selected_chunks=selected,
            citations=citations,
        )
