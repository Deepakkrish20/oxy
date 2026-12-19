"""Celery background tasks for document parsing, embedding, and pgvector indexing."""

import asyncio
import logging
from typing import Any
from uuid import UUID

from app.core.exceptions import ExternalServiceException
from app.db.session import SessionLocal
from app.services.documents.ingestion_runner import DocumentIngestionRunner
from app.services.documents.storage import MinIOStorageService
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    name="app.workers.document_tasks.ingest_document_task",
    autoretry_for=(ExternalServiceException,),
    retry_backoff=True,
    max_retries=3,
)
def ingest_document_task(
    self: Any,
    organization_id: str,
    document_id: str,
) -> dict[str, Any]:
    """Parse an uploaded MinIO document, chunk text, and index vectors into pgvector."""
    logger.info(
        "Starting ingest_document_task id=%s org=%s doc=%s",
        self.request.id,
        organization_id,
        document_id,
    )
    db = SessionLocal()
    try:
        runner = DocumentIngestionRunner(db=db, storage=MinIOStorageService())
        chunk_count = asyncio.run(
            runner.process_document(
                organization_id=UUID(organization_id),
                document_id=UUID(document_id),
            )
        )
        return {
            "status": "indexed",
            "task_id": str(self.request.id),
            "document_id": document_id,
            "chunks_indexed": chunk_count,
        }
    finally:
        db.close()
