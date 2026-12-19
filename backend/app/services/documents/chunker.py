"""Text chunking service turning ExtractedSection objects into DocumentChunkDTO lists."""

from uuid import UUID

from app.schemas.rag import DocumentChunkDTO
from app.services.documents.parsers.base import ExtractedSection


class TextChunker:
    """Splits extracted document sections into overlapping fixed-window chunks."""

    def __init__(self, chunk_size: int = 1000, chunk_overlap: int = 200) -> None:
        if chunk_size < 50:
            raise ValueError("chunk_size must be >= 50.")
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            raise ValueError("chunk_overlap must be >= 0 and < chunk_size.")
        self._chunk_size = chunk_size
        self._chunk_overlap = chunk_overlap

    def split_text(self, text: str) -> list[str]:
        """Split one text block into overlapping slices preferring whitespace boundaries."""
        cleaned = " ".join(text.split())
        if not cleaned:
            return []
        if len(cleaned) <= self._chunk_size:
            return [cleaned]

        slices: list[str] = []
        start = 0
        step_floor = max(1, self._chunk_size - self._chunk_overlap)
        while start < len(cleaned):
            end = min(len(cleaned), start + self._chunk_size)
            if end < len(cleaned):
                boundary = cleaned.rfind(" ", start + step_floor // 2, end)
                if boundary > start:
                    end = boundary
            slice_text = cleaned[start:end].strip()
            if slice_text:
                slices.append(slice_text)
            if end >= len(cleaned):
                break
            start = max(start + 1, end - self._chunk_overlap)
        return slices

    def build_chunk_dtos(
        self,
        sections: list[ExtractedSection],
        document_id: UUID,
        organization_id: UUID,
        knowledge_base_id: UUID,
    ) -> list[DocumentChunkDTO]:
        """Convert parsed sections into indexed DocumentChunkDTO payloads."""
        dtos: list[DocumentChunkDTO] = []
        chunk_index = 0
        for section in sections:
            for slice_text in self.split_text(section.text):
                dtos.append(
                    DocumentChunkDTO(
                        document_id=document_id,
                        organization_id=organization_id,
                        knowledge_base_id=knowledge_base_id,
                        chunk_index=chunk_index,
                        content=slice_text,
                        metadata=dict(section.metadata),
                    )
                )
                chunk_index += 1
        return dtos
