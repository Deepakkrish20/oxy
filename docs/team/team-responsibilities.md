# Four-Member Team Responsibilities & Ownership Map

This matrix ensures all four developers can build concurrently on separate branches with minimal merge conflicts.

---

## Ownership Matrix

| Member | Primary Branch | Owned Directories | Key Responsibilities |
| --- | --- | --- | --- |
| **Member 1** (Tech Lead / AI & Core) | `feature/backend-core` | `backend/app/core/`, `backend/app/db/base.py`, `backend/app/db/session.py`, `backend/app/services/{llm,embeddings,rag,chat,agents}/`, `docker-compose.yml` | Backend core, LLM gateway adapters, embedding & pgvector search, RAG orchestrator, chat/conversation APIs, DB foundation, PR coordination |
| **Member 2** (Frontend Lead) | `feature/frontend` | `frontend/**` | React UI, Tailwind components, layout, routing, TanStack Query hooks, Zustand stores, Axios integration, chat/upload/admin views |
| **Member 3** (Data & Ingestion) | `feature/document-processing` | `backend/app/services/{documents,connectors,knowledge_base}/`, `backend/app/workers/` | File upload APIs, MinIO lifecycle, PyMuPDF/python-docx/python-pptx/pandas/Docling parsers, Celery ingestion tasks, external connectors |
| **Member 4** (Security & Admin) | `feature/security-admin` | `backend/app/services/auth/`, `backend/app/api/dependencies/`, `backend/app/db/models/user.py` | Login/registration/JWT refresh, RBAC roles & permissions, tenant enforcement dependencies, admin user management, audit logs |

---

## Parallel Integration Rules

1. **Contracts First**: Before changing a shared request/response shape or DTO (`DocumentChunkDTO`, `ApiResponse`), update `docs/api/api-contracts.md` and get agreement from affected members.
2. **Router Registration**: Each backend developer creates their own endpoint modules under `backend/app/api/v1/endpoints/` (e.g., `auth.py`, `documents.py`, `chat.py`) and adds a single `include_router` line in `backend/app/api/v1/router.py` via PR.
3. **Database Migrations**: Run `alembic heads` before generating a new migration on `develop` to avoid broken migration chains.
4. **No Cross-Tenant Shortcuts**: Every repository/service query must filter by `organization_id` from the authenticated context.

---

## Member 1 Handover Summary (Ready for Parallel Development)

Member 1's core backend architecture (Phases 1–8) is complete and verified:
- **Core & DB**: FastAPI app (`app/main.py`), Pydantic `Settings`, structured logging, centralized `ErrorResponse` handlers, PostgreSQL 16 + `pgvector` migrations (`0001`–`0003`), `TenantScopedRepository`.
- **AI & RAG**: `LLMGateway` (`Ollama`, optional `Gemini` / `OpenAI` / `Anthropic`), `EmbeddingService` (`local_hash`, optional `ollama`) with dimension/model enforcement, `PgVectorSearchService`, `ChunkIngestionService`, `ContextBuilder`, `RAGOrchestrator`.
- **Chat API**: `/api/v1/chat/*` REST + SSE streaming endpoints wired to `get_current_tenant_context`.

### Next Integration Handoffs
- **Member 2 (Frontend)**: Consume `/api/v1/health` and `/api/v1/chat/*` using `frontend/src/services/apiClient.js` and the exact JSON/SSE shapes in `docs/api/api-contracts.md`.
- **Member 3 (Documents & KB)**: Implement `/api/v1/documents/*` and `/api/v1/knowledge-bases/*` endpoints, MinIO upload/download, file parsers, and Celery tasks calling `ChunkIngestionService.ingest_chunks()`.
- **Member 4 (Auth & RBAC)**: Implement `/api/v1/auth/*` and `/api/v1/admin/*` endpoints, DB-backed `Permission`/`AuditLog` models, and extend `get_current_tenant_context()` in `backend/app/api/dependencies/__init__.py` without altering its `TenantContext` return contract.
