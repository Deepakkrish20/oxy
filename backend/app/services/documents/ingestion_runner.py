"""Asynchronous document parsing, chunking, and pgvector ingestion runner."""

import logging
from pathlib import Path
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import BadRequestException, NotFoundException
from app.db.models.organization import Organization
from app.db.repositories.document import DocumentRepository
from app.services.documents.chunker import TextChunker
from app.services.documents.parsers import ParserRegistry, build_default_parser_registry
from app.services.documents.storage import ObjectStorageInterface
from app.services.embeddings.service import EmbeddingService
from app.services.rag.ingestion import ChunkIngestionService
from app.services.rag.vector_store import PgVectorSearchService

logger = logging.getLogger(__name__)


class DocumentIngestionRunner:
    """Downloads a document from storage, extracts chunks, and indexes vectors via Member 1."""

    def __init__(
        self,
        db: Session,
        storage: ObjectStorageInterface,
        settings: Settings | None = None,
        parser_registry: ParserRegistry | None = None,
        chunker: TextChunker | None = None,
        chunk_ingestion: ChunkIngestionService | None = None,
    ) -> None:
        self._db = db
        self._storage = storage
        self._settings = settings or get_settings()
        self._repo = DocumentRepository(db)
        self._parsers = parser_registry or build_default_parser_registry()
        self._explicit_chunker = chunker
        self._chunker = chunker or TextChunker(
            chunk_size=self._settings.CHUNK_SIZE_CHARS,
            chunk_overlap=self._settings.CHUNK_OVERLAP_CHARS,
        )
        if chunk_ingestion is not None:
            self._chunk_ingestion = chunk_ingestion
        else:
            embedding_service = EmbeddingService(settings=self._settings)
            expected_model = (
                embedding_service.active_model_name
                if self._settings.EMBEDDING_PROVIDER != "none"
                else None
            )
            vector_search = PgVectorSearchService(
                db=self._db,
                dimensions=self._settings.EMBEDDING_DIMENSIONS,
                expected_model=expected_model,
            )
            self._chunk_ingestion = ChunkIngestionService(embedding_service, vector_search)

    async def process_document(self, organization_id: UUID, document_id: UUID) -> int:
        """Execute processing -> indexed (or failed) ingestion lifecycle for one document."""
        doc = self._repo.get_by_id(organization_id, document_id)
        if doc is None:
            raise NotFoundException("Document not found within organization scope.")

        doc.status = "processing"
        doc.error_message = None
        self._db.commit()

        try:
            active_chunker = self._chunker
            if self._explicit_chunker is None:
                org_settings = self._db.execute(
                    select(Organization.settings_json).where(Organization.id == organization_id)
                ).scalar_one_or_none()
                idx_cfg = dict((org_settings or {}).get("index_settings") or {})
                chunk_size = int(idx_cfg.get("chunk_size_chars") or self._settings.CHUNK_SIZE_CHARS)
                chunk_overlap = int(
                    idx_cfg.get("chunk_overlap_chars")
                    if idx_cfg.get("chunk_overlap_chars") is not None
                    else self._settings.CHUNK_OVERLAP_CHARS
                )
                chunk_overlap = min(chunk_overlap, max(0, chunk_size - 1))
                active_chunker = TextChunker(chunk_size=chunk_size, chunk_overlap=chunk_overlap)

            raw_bytes = self._storage.download_bytes(doc.storage_key)
            filename = Path(doc.storage_key).name or doc.title
            sections = self._parsers.parse(raw_bytes, filename)
            chunks = active_chunker.build_chunk_dtos(
                sections=sections,
                document_id=doc.id,
                organization_id=doc.organization_id,
                knowledge_base_id=doc.knowledge_base_id,
            )
            if not chunks:
                raise BadRequestException(f"No extractable text found in document '{doc.title}'.")

            indexed_count = await self._chunk_ingestion.ingest_chunks(chunks)
            doc.status = "indexed"
            doc.chunk_count = indexed_count
            doc.error_message = None
            self._db.commit()
            logger.info(
                "Document indexed: org=%s doc=%s chunks=%s",
                organization_id,
                document_id,
                indexed_count,
            )
            return indexed_count
        except Exception as exc:
            self._db.rollback()
            failed_doc = self._repo.get_by_id(organization_id, document_id)
            if failed_doc is not None:
                failed_doc.status = "failed"
                failed_doc.chunk_count = 0
                failed_doc.error_message = str(exc)[:1000]
                self._db.commit()
            logger.exception(
                "Document ingestion failed: org=%s doc=%s", organization_id, document_id
            )
            raise
