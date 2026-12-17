# System Architecture

## 1. High-Level Overview

The Enterprise AI Knowledge Management Platform follows a modular, multi-tenant, service-oriented monorepo architecture:

```text
+-------------------+       HTTPS/REST       +-----------------------+
|  React + Vite UI  | <--------------------> |   FastAPI Backend     |
|  (JavaScript ESM) |                        |   (/api/v1/*)         |
+-------------------+                        +-----------+-----------+
                                                         |
                 +-------------------+-------------------+-------------------+
                 |                   |                   |                   |
                 v                   v                   v                   v
        +--------+--------+ +--------+--------+ +--------+--------+ +--------+--------+
        | PostgreSQL 16   | | Redis 7.4       | | MinIO Storage   | | LLM Gateway     |
        | + pgvector      | | (Broker/Cache)  | | (S3 Objects)    | | (Ollama / etc.) |
        +-----------------+ +--------+--------+ +-----------------+ +-----------------+
                                     |
                                     v
                            +--------+--------+
                            | Celery Worker   |
                            | (Async Parsing) |
                            +-----------------+
```

---

## 2. Core Architectural Principles

1. **Tenant Isolation by Default**: Every domain table (`users`, `roles`, `knowledge_bases`, `documents`, `document_chunks`) inherits `TenantScopedMixin` (`organization_id` FK). All data access must use `TenantScopedRepository` or explicit `organization_id` filtering.
2. **Provider-Independent AI Gateway**: Business logic never depends directly on a single LLM or embedding vendor. `LLMGateway` and `EmbeddingService` delegate to interchangeable adapters (`LLMProviderInterface`, `EmbeddingProviderInterface`).
3. **Zero-Cost Startup**: No paid API credentials are required to boot the API, run migrations, execute tests, or render the UI.
4. **Object Storage Separation**: Uploaded documents are stored in MinIO (`MinIOStorageService`), never inside the source tree or database BLOBs.
5. **Asynchronous Ingestion**: Heavy document parsing, chunking, and embedding run in Celery workers backed by Redis.

---

## 3. Data Model Foundation & Current Schema (`0001` – `0003`)

### Implemented Tables (`backend/app/db/models/`)
- `organizations` — Top-level tenant boundary (`id` UUID, `name`, `slug`, `is_active`).
- `roles` — Organization-scoped role definitions (`id`, `organization_id`, `name`, `description`).
- `users` — Organization-scoped user accounts (`id`, `organization_id`, `email`, `hashed_password`, `role_id`, `is_active`).
- `knowledge_bases` — Logical document collections (`id`, `organization_id`, `name`, `description`).
- `documents` — Document metadata + MinIO `storage_key` + processing `status`.
- `document_chunks` — Chunk text, JSON `metadata`, `embedding_model`, `embedding_dimensions`, and `EmbeddingVector(1536)` (`pgvector` `VECTOR(1536)` with HNSW cosine index `ix_document_chunks_embedding_cosine` on PostgreSQL).
- `conversations` — Tenant- and user-scoped chat sessions (`id`, `organization_id`, `user_id`, `title`, `model_provider`, `model_name`, `is_archived`).
- `messages` — Ordered conversation turns (`id`, `organization_id`, `conversation_id`, `role`, `content`, `sequence_number`, `sources`, `metadata`).

### Remaining Feature Entities (By Owner)
- **Member 4 (Security & Admin)**: `permissions`, `role_permissions`, `audit_logs`
- **Member 1 (Future Agent Extensions)**: `agents`

---

## 4. Service Communication & Data Flow

1. **Health & Observability**: `GET /api/v1/health` attaches `X-Request-ID` and checks live connectivity to PostgreSQL (`pgvector_enabled`), Redis, and MinIO.
2. **Chunk Ingestion (Member 3 -> Member 1)**:
   - Member 3 extracts chunks into `DocumentChunkDTO` objects and calls `ChunkIngestionService.ingest_chunks()` -> `EmbeddingService` enforces `EMBEDDING_DIMENSIONS` (`1536`) -> `PgVectorSearchService.upsert_chunks()` verifies tenant ownership and stores vectors in `document_chunks`.
3. **Chat & RAG Pipeline (Implemented)**:
   - Client sends `POST /api/v1/chat/completions` with JWT Bearer token -> `get_current_tenant_context` resolves `TenantContext` -> `ChatService` verifies conversation ownership and persists user turn -> `RAGOrchestrator` enforces mandatory `RetrievalPermissions` -> `RetrievalService` + `PgVectorSearchService` retrieve top-k chunks -> `ContextBuilder` ranks and constructs `[Source N]` prompt -> `LLMGateway` generates completion/SSE stream -> `ChatService` persists assistant reply and exact `citations`.
