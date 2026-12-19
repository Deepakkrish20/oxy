"""Document upload, batch ingestion, re-index, chunk preview, download, and deletion service."""

import hashlib
import uuid
from collections.abc import Callable
from pathlib import Path
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.core.exceptions import BadRequestException, ExternalServiceException, NotFoundException
from app.db.models import Document
from app.db.repositories.document import DocumentRepository
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.documents import (
    BulkReindexRequest,
    BulkReindexResponse,
    DocumentBatchUploadItem,
    DocumentBatchUploadResponse,
    DocumentChunkPreview,
    DocumentSummary,
    DocumentUpdateRequest,
    DocumentUploadResponse,
)
from app.services.documents.parsers import ParserRegistry, build_default_parser_registry
from app.services.documents.storage import ObjectStorageInterface

TaskDispatcher = Callable[[UUID, UUID], str | None]


def dispatch_celery_document_ingestion(organization_id: UUID, document_id: UUID) -> str | None:
    """Enqueue document ingestion onto Celery/Redis."""
    from app.workers.document_tasks import ingest_document_task

    try:
        async_result = ingest_document_task.delay(str(organization_id), str(document_id))
        return str(async_result.id) if async_result and async_result.id else None
    except Exception as exc:
        raise ExternalServiceException(
            "Document uploaded, but queueing background ingestion failed.",
            details=str(exc),
        ) from exc


class DocumentService:
    """Coordinates tenant-scoped MinIO storage, Document DB records, and Celery dispatch."""

    def __init__(
        self,
        db: Session,
        storage: ObjectStorageInterface,
        settings: Settings | None = None,
        parser_registry: ParserRegistry | None = None,
        task_dispatcher: TaskDispatcher | None = None,
    ) -> None:
        self._db = db
        self._storage = storage
        self._settings = settings or get_settings()
        self._repo = DocumentRepository(db)
        self._parsers = parser_registry or build_default_parser_registry()
        self._dispatch_task = task_dispatcher or dispatch_celery_document_ingestion

    @staticmethod
    def _to_summary(doc: Document) -> DocumentSummary:
        return DocumentSummary(
            id=doc.id,
            knowledge_base_id=doc.knowledge_base_id,
            title=doc.title,
            content_type=doc.content_type,
            storage_key=doc.storage_key,
            status=doc.status,  # type: ignore[arg-type]
            file_size_bytes=doc.file_size_bytes,
            chunk_count=doc.chunk_count,
            boost=int(getattr(doc, "boost", 0) or 0),
            is_hidden=bool(getattr(doc, "is_hidden", False)),
            content_sha256=doc.content_sha256,
            error_message=doc.error_message,
            created_at=doc.created_at,
            updated_at=doc.updated_at,
        )

    @staticmethod
    def _sanitize_filename(filename: str) -> str:
        safe_name = Path(filename).name.strip()
        if not safe_name:
            raise BadRequestException("Uploaded file must have a valid filename.")
        return safe_name.replace(" ", "_")

    def _assert_kb_accessible(self, tenant: TenantContext, knowledge_base_id: UUID) -> None:
        if tenant.allowed_knowledge_base_ids is not None and (
            knowledge_base_id not in tenant.allowed_knowledge_base_ids
        ):
            raise NotFoundException("Knowledge base not found within permitted scope.")

        if not self._repo.knowledge_base_exists(tenant.organization_id, knowledge_base_id):
            raise NotFoundException("Knowledge base not found within organization scope.")

    def _get_owned_document_entity(self, tenant: TenantContext, document_id: UUID) -> Document:
        doc = self._repo.get_by_id(tenant.organization_id, document_id)
        if doc is None:
            raise NotFoundException("Document not found.")
        if tenant.allowed_knowledge_base_ids is not None and (
            doc.knowledge_base_id not in tenant.allowed_knowledge_base_ids
        ):
            raise NotFoundException("Document not found within permitted scope.")
        return doc

    def upload_document(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        filename: str,
        content_type: str,
        data: bytes,
        title: str | None = None,
        external_source_id: str | None = None,
        content_sha256: str | None = None,
        deduplicate: bool = False,
    ) -> DocumentUploadResponse:
        """Validate upload, optionally deduplicate, persist to MinIO, record DB, and queue job."""
        if not data:
            raise BadRequestException("Uploaded file cannot be empty.")
        if len(data) > self._settings.MAX_UPLOAD_SIZE_BYTES:
            raise BadRequestException(
                f"File exceeds maximum allowed size of "
                f"{self._settings.MAX_UPLOAD_SIZE_BYTES} bytes."
            )

        safe_filename = self._sanitize_filename(filename)
        if not self._parsers.is_supported(safe_filename):
            allowed = ", ".join(self._parsers.supported_extensions())
            raise BadRequestException(
                f"Unsupported file type for '{safe_filename}'. Allowed extensions: {allowed}."
            )

        self._assert_kb_accessible(tenant, knowledge_base_id)

        computed_sha256 = content_sha256 or hashlib.sha256(data).hexdigest()
        if deduplicate:
            existing = self._repo.get_by_sha256(
                organization_id=tenant.organization_id,
                knowledge_base_id=knowledge_base_id,
                content_sha256=computed_sha256,
            )
            if existing is not None:
                return DocumentUploadResponse(
                    document_id=existing.id,
                    knowledge_base_id=existing.knowledge_base_id,
                    storage_key=existing.storage_key,
                    status=existing.status,  # type: ignore[arg-type]
                    task_id=None,
                    deduplicated=True,
                    file_size_bytes=existing.file_size_bytes,
                    content_sha256=existing.content_sha256,
                )

        doc_id = uuid.uuid4()
        storage_key = f"{tenant.organization_id}/{knowledge_base_id}/{doc_id}/{safe_filename}"
        effective_content_type = content_type or "application/octet-stream"
        effective_title = (title or safe_filename).strip() or safe_filename

        self._storage.upload_bytes(storage_key, data, effective_content_type)
        doc = Document(
            id=doc_id,
            organization_id=tenant.organization_id,
            knowledge_base_id=knowledge_base_id,
            title=effective_title,
            storage_key=storage_key,
            content_type=effective_content_type,
            status="pending",
            file_size_bytes=len(data),
            chunk_count=0,
            error_message=None,
            external_source_id=external_source_id,
            content_sha256=computed_sha256,
        )
        try:
            self._repo.create(doc)
            self._db.commit()
            self._db.refresh(doc)
        except Exception:
            self._db.rollback()
            self._storage.delete_object(storage_key)
            raise

        task_id = self._dispatch_task(tenant.organization_id, doc.id)
        return DocumentUploadResponse(
            document_id=doc.id,
            knowledge_base_id=doc.knowledge_base_id,
            storage_key=doc.storage_key,
            status="pending",
            task_id=task_id,
            deduplicated=False,
            file_size_bytes=doc.file_size_bytes,
            content_sha256=doc.content_sha256,
        )

    def upload_batch(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        files: list[tuple[str, str, bytes]],
        deduplicate: bool = False,
    ) -> DocumentBatchUploadResponse:
        """Process multiple uploads cleanly, reporting per-file outcomes without failing all."""
        if not files:
            raise BadRequestException("At least one file is required for batch upload.")
        self._assert_kb_accessible(tenant, knowledge_base_id)

        results: list[DocumentBatchUploadItem] = []
        succeeded = 0
        failed = 0

        for filename, content_type, data in files:
            try:
                uploaded = self.upload_document(
                    tenant=tenant,
                    knowledge_base_id=knowledge_base_id,
                    filename=filename,
                    content_type=content_type,
                    data=data,
                    deduplicate=deduplicate,
                )
                results.append(
                    DocumentBatchUploadItem(
                        filename=filename or "file",
                        success=True,
                        document=uploaded,
                    )
                )
                succeeded += 1
            except Exception as exc:
                results.append(
                    DocumentBatchUploadItem(
                        filename=filename or "file",
                        success=False,
                        error=getattr(exc, "message", None) or str(exc),
                    )
                )
                failed += 1

        return DocumentBatchUploadResponse(
            knowledge_base_id=knowledge_base_id,
            total_files=len(files),
            succeeded=succeeded,
            failed=failed,
            items=results,
        )

    def list_documents(
        self,
        tenant: TenantContext,
        pagination: PaginationParams,
        knowledge_base_id: UUID | None = None,
        status: str | None = None,
        search_query: str | None = None,
        visibility: str | None = None,
    ) -> PaginatedResponse[DocumentSummary]:
        """List paginated documents scoped to tenant organization and optional filters."""
        if knowledge_base_id is not None and tenant.allowed_knowledge_base_ids is not None:
            if knowledge_base_id not in tenant.allowed_knowledge_base_ids:
                return PaginatedResponse(
                    items=[],
                    total=0,
                    limit=pagination.limit,
                    offset=pagination.offset,
                )

        rows, total = self._repo.list_by_organization_and_kb(
            organization_id=tenant.organization_id,
            knowledge_base_id=knowledge_base_id,
            status=status,
            search_query=search_query,
            visibility=visibility,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[self._to_summary(row) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def get_document(self, tenant: TenantContext, document_id: UUID) -> DocumentSummary:
        """Return one tenant-scoped document record."""
        doc = self._get_owned_document_entity(tenant, document_id)
        return self._to_summary(doc)

    def update_document(
        self,
        tenant: TenantContext,
        document_id: UUID,
        payload: DocumentUpdateRequest,
    ) -> DocumentSummary:
        """Rename a document or reassign it (along with its chunks) to another tenant KB."""
        doc = self._get_owned_document_entity(tenant, document_id)

        if payload.title is not None:
            clean_title = payload.title.strip()
            if clean_title:
                doc.title = clean_title

        if (
            payload.knowledge_base_id is not None
            and payload.knowledge_base_id != doc.knowledge_base_id
        ):
            self._assert_kb_accessible(tenant, payload.knowledge_base_id)
            doc.knowledge_base_id = payload.knowledge_base_id
            self._repo.reassign_chunks_knowledge_base(
                organization_id=tenant.organization_id,
                document_id=doc.id,
                target_kb_id=payload.knowledge_base_id,
            )

        if payload.boost is not None:
            doc.boost = payload.boost

        if payload.is_hidden is not None:
            doc.is_hidden = payload.is_hidden

        self._db.commit()
        self._db.refresh(doc)
        return self._to_summary(doc)

    def reindex_all(
        self, tenant: TenantContext, payload: BulkReindexRequest
    ) -> BulkReindexResponse:
        """Clear stale chunks and enqueue re-indexing across eligible tenant documents."""
        if payload.knowledge_base_id is not None:
            self._assert_kb_accessible(tenant, payload.knowledge_base_id)

        targets = self._repo.list_reindex_targets(
            organization_id=tenant.organization_id,
            knowledge_base_id=payload.knowledge_base_id,
            allowed_knowledge_base_ids=tenant.allowed_knowledge_base_ids,
            include_indexed=payload.include_indexed,
            failed_only=payload.failed_only,
        )
        queued_ids: list[UUID] = []
        for doc in targets:
            self._repo.delete_chunks_for_document(tenant.organization_id, doc.id)
            doc.status = "pending"
            doc.chunk_count = 0
            doc.error_message = None
            queued_ids.append(doc.id)

        self._db.commit()

        for doc_id in queued_ids:
            self._dispatch_task(tenant.organization_id, doc_id)

        return BulkReindexResponse(queued_count=len(queued_ids), document_ids=queued_ids)

    def reindex_document(self, tenant: TenantContext, document_id: UUID) -> DocumentUploadResponse:
        """Clear existing chunks, reset status to pending, and re-queue Celery ingestion."""
        doc = self._get_owned_document_entity(tenant, document_id)
        self._repo.delete_chunks_for_document(tenant.organization_id, doc.id)
        doc.status = "pending"
        doc.chunk_count = 0
        doc.error_message = None
        self._db.commit()
        self._db.refresh(doc)

        task_id = self._dispatch_task(tenant.organization_id, doc.id)
        return DocumentUploadResponse(
            document_id=doc.id,
            knowledge_base_id=doc.knowledge_base_id,
            storage_key=doc.storage_key,
            status="pending",
            task_id=task_id,
            deduplicated=False,
            file_size_bytes=doc.file_size_bytes,
            content_sha256=doc.content_sha256,
        )

    def list_document_chunks(
        self,
        tenant: TenantContext,
        document_id: UUID,
        pagination: PaginationParams,
    ) -> PaginatedResponse[DocumentChunkPreview]:
        """List extracted vector-indexed chunks belonging to an owned document."""
        doc = self._get_owned_document_entity(tenant, document_id)
        rows, total = self._repo.list_chunks(
            organization_id=tenant.organization_id,
            document_id=doc.id,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[
                DocumentChunkPreview(
                    id=row.id,
                    chunk_index=row.chunk_index,
                    content=row.content,
                    metadata=dict(row.metadata_json or {}),
                    embedding_model=row.embedding_model,
                )
                for row in rows
            ],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def download_document(
        self, tenant: TenantContext, document_id: UUID
    ) -> tuple[str, str, bytes]:
        """Fetch original uploaded bytes from MinIO for an owned document."""
        doc = self._get_owned_document_entity(tenant, document_id)
        data = self._storage.download_bytes(doc.storage_key)
        filename = Path(doc.storage_key).name or doc.title
        return filename, doc.content_type or "application/octet-stream", data

    def find_by_external_source(
        self,
        organization_id: UUID,
        knowledge_base_id: UUID,
        external_source_id: str,
    ) -> Document | None:
        """Return an existing tenant- and KB-scoped document matching external_source_id."""
        return self._repo.get_by_external_source(
            organization_id=organization_id,
            knowledge_base_id=knowledge_base_id,
            external_source_id=external_source_id,
        )

    def delete_document(self, tenant: TenantContext, document_id: UUID) -> None:
        """Delete document DB record (cascading chunks) and remove MinIO object."""
        doc = self._get_owned_document_entity(tenant, document_id)
        storage_key = doc.storage_key
        self._repo.delete_by_id(tenant.organization_id, document_id)
        self._db.commit()
        self._storage.delete_object(storage_key)
