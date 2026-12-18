"""Document upload, listing, retrieval, deletion, and task dispatch service."""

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
from app.schemas.documents import DocumentSummary, DocumentUploadResponse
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
            created_at=doc.created_at,
            updated_at=doc.updated_at,
        )

    @staticmethod
    def _sanitize_filename(filename: str) -> str:
        safe_name = Path(filename).name.strip()
        if not safe_name:
            raise BadRequestException("Uploaded file must have a valid filename.")
        return safe_name.replace(" ", "_")

    def upload_document(
        self,
        tenant: TenantContext,
        knowledge_base_id: UUID,
        filename: str,
        content_type: str,
        data: bytes,
        title: str | None = None,
    ) -> DocumentUploadResponse:
        """Validate upload, persist raw object to MinIO, record Document, and queue Celery."""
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

        if tenant.allowed_knowledge_base_ids is not None and (
            knowledge_base_id not in tenant.allowed_knowledge_base_ids
        ):
            raise NotFoundException("Knowledge base not found within permitted scope.")

        if not self._repo.knowledge_base_exists(tenant.organization_id, knowledge_base_id):
            raise NotFoundException("Knowledge base not found within organization scope.")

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
        )

    def list_documents(
        self,
        tenant: TenantContext,
        pagination: PaginationParams,
        knowledge_base_id: UUID | None = None,
    ) -> PaginatedResponse[DocumentSummary]:
        """List paginated documents scoped to tenant organization and optional KB."""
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
        doc = self._repo.get_by_id(tenant.organization_id, document_id)
        if doc is None:
            raise NotFoundException("Document not found.")
        return self._to_summary(doc)

    def delete_document(self, tenant: TenantContext, document_id: UUID) -> None:
        """Delete document DB record (cascading chunks) and remove MinIO object."""
        doc = self._repo.get_by_id(tenant.organization_id, document_id)
        if doc is None:
            raise NotFoundException("Document not found.")

        storage_key = doc.storage_key
        self._repo.delete_by_id(tenant.organization_id, document_id)
        self._db.commit()
        self._storage.delete_object(storage_key)
