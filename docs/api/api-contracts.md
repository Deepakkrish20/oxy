# API & Shared Data Contracts

## 1. REST API Conventions

- **Base Prefix**: `/api/v1`
- **Content-Type**: `application/json` (or `multipart/form-data` for binary document uploads)
- **Request Tracing**: Every request accepts an optional `X-Request-ID` header and always returns `X-Request-ID` in the response.
- **OpenAPI Docs**: Served at `/docs` (Swagger UI), `/redoc`, and `/openapi.json`.

### Standard Success Envelope (`ApiResponse[DataT]`)

```json
{
  "success": true,
  "data": {},
  "message": "Optional status message"
}
```

### Standard Paginated Collection (`ApiResponse[PaginatedResponse[ItemT]]`)

Query parameters via `Depends(get_pagination_params)`: `limit` (`1..100`, default `20`), `offset` (`>= 0`, default `0`).

```json
{
  "success": true,
  "data": {
    "items": [],
    "total": 0,
    "limit": 20,
    "offset": 0
  },
  "message": null
}
```

### Standard Error Envelope (`ErrorResponse`)

All `4xx` / `5xx` errors (`AppException`, `StarletteHTTPException`, `RequestValidationError`, unhandled `500`) return:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "loc": ["body", "message"], "msg": "String should have at least 1 character", "type": "string_too_short" }
    ]
  },
  "request_id": "uuid-v4"
}
```

Standard error codes (`backend/app/core/exceptions.py`):
- `400` `BAD_REQUEST` (`BadRequestException`)
- `401` `UNAUTHORIZED` (`UnauthorizedException`)
- `403` `FORBIDDEN` (`ForbiddenException`)
- `404` `NOT_FOUND` (`NotFoundException` or unknown route)
- `409` `CONFLICT` (`ConflictException`)
- `422` `VALIDATION_ERROR` (`RequestValidationError`)
- `500` `INTERNAL_SERVER_ERROR`
- `501` `NOT_IMPLEMENTED` (`NotImplementedException` — used by Phase 3 contract stubs)
- `503` `EXTERNAL_SERVICE_ERROR` (`ExternalServiceException`)

---

## 2. Service, Repository & Dependency Injection Conventions

1. **Thin Endpoints (`app/api/v1/endpoints/`)**: Only validate schemas, inject dependencies, call services, and return `ApiResponse[...]`. Never put SQL or business logic inside route handlers.
2. **Dependency Injection (`app/api/dependencies/`)**:
   - `get_app_settings() -> Settings`
   - `get_db_session() -> Generator[Session]`
   - `get_storage_service() -> ObjectStorageInterface`
   - `get_pagination_params(limit, offset) -> PaginationParams`
   - `get_current_tenant_context() -> TenantContext` *(placeholder owned by Member 4; returns `TenantContext(user_id, organization_id, role)` once JWT auth is implemented)*
3. **Repositories (`app/db/repositories/base.py`)**: All tenant-owned tables must use `TenantScopedRepository` (`get_by_id`, `list_by_organization`, `count_by_organization`, `create`, `delete_by_id`), requiring `organization_id` on every lookup/delete.

---

## 3. Implemented & Contracted Endpoints (`/api/v1`)

### Health (`Health`)
- `GET /api/v1/health` *(Implemented)* -> `ApiResponse[HealthStatusData]` reporting FastAPI status + live `database` (`pgvector_enabled`), `redis`, and `minio` checks.

### Chat (`Chat` — Member 1, Implemented in Phase 7)
Defined in `backend/app/api/v1/endpoints/chat.py` and `backend/app/schemas/chat.py`.
All `/api/v1/chat/*` routes require `Authorization: Bearer <access_token>` (`get_current_tenant_context`).

#### 1. `POST /api/v1/chat/completions`
Request body (`ChatQueryRequest`):
```json
{
  "conversation_id": "uuid-or-null",
  "knowledge_base_ids": ["optional-kb-uuid"],
  "message": "What is our remote work policy?",
  "provider": "optional-provider-override",
  "model": "optional-model-override",
  "stream": false
}
```
Response (`stream=false`, `200 OK`, `ApiResponse[ChatMessageResponse]`):
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "conversation_id": "uuid",
    "role": "assistant",
    "content": "Answer grounded in retrieved context [Source 1].",
    "sequence_number": 2,
    "citations": [
      {
        "document_id": "uuid",
        "knowledge_base_id": "uuid",
        "chunk_index": 0,
        "score": 0.89,
        "snippet": "Remote work policy details..."
      }
    ],
    "grounded": true,
    "metadata": { "grounded": true, "provider": "ollama", "model": "llama3.2", "usage": {} },
    "created_at": "2026-12-17T09:45:00Z"
  },
  "message": null
}
```
Response (`stream=true`, `200 OK`, `text/event-stream` Server-Sent Events):
- `event: metadata` -> `{"conversation_id": "uuid", "grounded": true, "citations": [...]}`
- `event: token` -> `{"token": "..."}` (emitted per token chunk)
- `event: done` -> `{"message": { ...ChatMessageResponse... }}`
- `event: error` -> `{"code": "LLM_TIMEOUT", "message": "..."}` (if provider fails mid-stream)

#### 2. `GET /api/v1/chat/conversations`
Query: `include_archived` (`bool`, default `false`), `limit` (`1..100`, default `20`), `offset` (`>= 0`, default `0`).
Response: `ApiResponse[PaginatedResponse[ConversationSummary]]`.

#### 3. `GET /api/v1/chat/conversations/{conversation_id}`
Response: `ApiResponse[ConversationSummary]` (`403` if owned by another user in same org, `404` if missing or cross-org).

#### 4. `GET /api/v1/chat/conversations/{conversation_id}/messages`
Query: `limit` (`1..100`, default `20`), `offset` (`>= 0`, default `0`).
Response: `ApiResponse[PaginatedResponse[ChatMessageResponse]]` ordered by `sequence_number` ascending.

#### 5. `DELETE /api/v1/chat/conversations/{conversation_id}`
Response: `ApiResponse[{"id": "uuid", "status": "deleted"}]`.

### Documents (`Documents` — Member 3, Implemented)
Defined in `backend/app/api/v1/endpoints/documents.py` and `backend/app/schemas/documents.py`.
All `/api/v1/documents/*` routes require `Authorization: Bearer <access_token>`:
- `POST /api/v1/documents/upload` (`multipart/form-data`: `knowledge_base_id`, `file`, optional `title`) -> `ApiResponse[DocumentUploadResponse]` (stores file in MinIO, creates `Document` row `status="pending"`, queues `app.workers.document_tasks.ingest_document_task`)
- `GET /api/v1/documents` — Query: `knowledge_base_id` (optional `UUID`), `limit`, `offset` -> `ApiResponse[PaginatedResponse[DocumentSummary]]`
- `GET /api/v1/documents/{document_id}` — Path: `UUID` -> `ApiResponse[DocumentSummary]`
- `DELETE /api/v1/documents/{document_id}` — Path: `UUID` -> `ApiResponse[{"id": "uuid", "status": "deleted"}]` (removes DB record, cascaded chunks, and MinIO object)

Supported formats: `.pdf` (`PyMuPDF`), `.docx` (`python-docx`), `.pptx` (`python-pptx`), `.csv` / `.xlsx` (`pandas`), `.txt`, `.md`.

### Knowledge Bases (`Knowledge Bases` — Implemented)
Defined in `backend/app/api/v1/endpoints/knowledge_bases.py` and `backend/app/schemas/knowledge_base.py`.
All `/api/v1/knowledge-bases/*` routes require `Authorization: Bearer <access_token>`:
- `POST /api/v1/knowledge-bases` — Body: `KnowledgeBaseCreateRequest` -> `ApiResponse[KnowledgeBaseResponse]` (`409` on duplicate name in org)
- `GET /api/v1/knowledge-bases` — Query: `limit`, `offset` -> `ApiResponse[PaginatedResponse[KnowledgeBaseResponse]]` (includes `document_count`)
- `GET /api/v1/knowledge-bases/{knowledge_base_id}` — Path: `UUID` -> `ApiResponse[KnowledgeBaseResponse]`
- `PATCH /api/v1/knowledge-bases/{knowledge_base_id}` — Path: `UUID`, Body: `KnowledgeBaseUpdateRequest` -> `ApiResponse[KnowledgeBaseResponse]`
- `DELETE /api/v1/knowledge-bases/{knowledge_base_id}` — Path: `UUID` -> `ApiResponse[{"id": "uuid", "status": "deleted"}]` (cascades documents/chunks and deletes MinIO objects)

### External Connectors (`Connectors` — Implemented)
Defined in `backend/app/api/v1/endpoints/connectors.py` and `backend/app/schemas/connectors.py`:
- `GET /api/v1/connectors/types` — Lists available connectors (`web_url`, `github`)
- `POST /api/v1/connectors/sync` *(requires JWT)* — Fetches external resources and queues them into `DocumentService` (MinIO + Celery + `pgvector`)

> **Note**: `/api/v1/chat/*`, `/api/v1/documents/*`, `/api/v1/knowledge-bases/*`, and `/api/v1/connectors/*` are implemented. `/api/v1/auth/*`, `/api/v1/admin/*`, and `/api/v1/agents/*` remain for their respective phases.

---

## 4. Cross-Member Backend Contracts

### Member 3 -> Member 1: Chunk Ingestion & `DocumentChunkDTO` (`backend/app/schemas/rag.py`, `backend/app/services/rag/ingestion.py`)

When Member 3's document parsing pipeline extracts chunks (from PyMuPDF, python-docx, python-pptx, pandas, or Docling), it must emit `DocumentChunkDTO` objects and pass them into `ChunkIngestionService.ingest_chunks(chunks)` (or directly into `EmbeddingService` -> `PgVectorSearchService.upsert_chunks()`).

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `document_id` | `UUID` | Yes | Parent `documents.id` (must belong to `organization_id`) |
| `organization_id` | `UUID` | Yes | Tenant `organizations.id` |
| `knowledge_base_id` | `UUID` | Yes | Parent `knowledge_bases.id` (must belong to `organization_id`) |
| `chunk_index` | `int (>= 0)` | Yes | Zero-based chunk order within the document |
| `content` | `str` | Yes | Extracted text content |
| `metadata` | `dict` | No | Scalar/JSON metadata used for filtering (e.g. `{"department": "hr", "page": 1, "source": "handbook.pdf"}`) |
| `embedding` | `list[float] \| null` | No | Leave `None` when calling `ChunkIngestionService.ingest_chunks()`; if pre-populated, length must match `EMBEDDING_DIMENSIONS` (`1536`) |
| `embedding_model` | `str \| null` | No | Automatically stamped by `ChunkIngestionService`; if supplied, must match active `EMBEDDING_MODEL_NAME` |

**Example Member 3 Ingestion Flow (Inside Celery Task or Service):**

```python
from app.schemas.rag import DocumentChunkDTO
from app.services.embeddings import EmbeddingService
from app.services.rag import ChunkIngestionService, PgVectorSearchService

embedding_service = EmbeddingService(settings=settings)
vector_search = PgVectorSearchService(
    db=db,
    dimensions=settings.EMBEDDING_DIMENSIONS,
    expected_model=embedding_service.active_model_name,
)
ingestion = ChunkIngestionService(embedding_service, vector_search)

chunks = [
    DocumentChunkDTO(
        document_id=document.id,
        organization_id=document.organization_id,
        knowledge_base_id=document.knowledge_base_id,
        chunk_index=idx,
        content=text,
        metadata={"source": document.title, "page": page_num},
    )
    for idx, (text, page_num) in enumerate(extracted_pages)
]
upserted_count = await ingestion.ingest_chunks(chunks)
db.commit()
```

**Retrieval & Access Control Rules:**
- Every retrieval call (`RetrievalQueryDTO`) requires `organization_id` and supports `knowledge_base_ids`, `metadata_filters`, `top_k`, and `min_score`.
- `PgVectorSearchService` verifies tenant ownership of `Document` and `KnowledgeBase` records on both insertion and search—never bypass `organization_id` scoping.
- Vector dimensions (`EMBEDDING_DIMENSIONS`, default `1536`) and `embedding_model` are strictly enforced; mismatches raise `400 EMBEDDING_DIMENSION_MISMATCH` or `EMBEDDING_MODEL_MISMATCH`.

### Member 3: Celery Worker Tasks (`backend/app/workers/`)
- Register tasks in `backend/app/workers/` (discovered via `celery_app.autodiscover_tasks(["app.workers"])`).
- Pass `organization_id` and `document_id` UUID strings (never binary file bytes over Redis); fetch raw bytes via `MinIOStorageService.download_bytes(storage_key)`.

### Member 4 -> All Modules: Auth & Tenant Context
- Replace `get_current_tenant_context` in `backend/app/api/dependencies/__init__.py` using `decode_token` (`backend/app/core/security.py`) to resolve `TenantContext(user_id, organization_id, role)`.
- Add `/api/v1/auth/*` and `/api/v1/admin/*` routers and mount them in `backend/app/api/v1/router.py`.

### Member 2 -> Backend: Frontend Integration
- Use `frontend/src/services/apiClient.js` against `VITE_API_BASE_URL` (`http://localhost:8000/api/v1`).
- Unwrap `response.data` for `ApiResponse` payloads and handle `error.code` / `error.message` / `request_id` from `ErrorResponse`.
