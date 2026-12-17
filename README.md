# Enterprise AI Knowledge Management & Assistant Platform

A modular, production-oriented Enterprise AI Knowledge Management and AI Assistant Platform inspired functionally by enterprise RAG platforms, built with a zero-budget open-source stack.

> **Project Phase**: Foundation & Architecture Setup (Phase 0). Core infrastructure, shared data models, provider-independent AI/RAG interfaces, and frontend/backend application shells are initialized for parallel 4-developer implementation.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19 (JavaScript ESM), Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Axios, TanStack Query, Zustand, React Hook Form, Zod, Lucide React, ESLint, Prettier |
| **Backend** | Python 3.13, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2.x, Alembic, Psycopg 3, PyJWT, pwdlib (Argon2), HTTPX, Pytest, Ruff |
| **Data & Storage** | PostgreSQL 16 + `pgvector`, Redis 7.4, MinIO (S3-compatible object storage) |
| **Background Jobs** | Celery 5.x with Redis broker/result backend |
| **AI & RAG** | Provider-independent `LLMGateway`, `EmbeddingService`, `RAGOrchestrator`, optional local Ollama adapter (no paid API keys required at startup) |
| **Infrastructure** | Docker, Docker Compose, Git, GitHub Actions CI |

---

## Prerequisites

- **Git** (`2.x`)
- **Node.js LTS** (`22.x`) & **npm** (`10.x`)
- **Python** (`3.12+` / `3.13.x`) with `venv`
- **Docker Desktop** & **Docker Compose** (for PostgreSQL + `pgvector`, Redis, and MinIO containers)
- **PostgreSQL client (`psql`)** *(optional for direct DB inspection)*
- **Ollama** *(optional for local open-source LLM inference)*

See [docs/setup/installation-guide.md](docs/setup/installation-guide.md) for OS-specific installation instructions and verification commands.

---

## Quick Start

### 1. Configure Environment Variables

Never commit `.env` files. Copy the templates first:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Replace placeholder secrets (`SECRET_KEY`, `POSTGRES_PASSWORD`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`) in your local `.env` files.

### 2. Start Infrastructure & Containers (Requires Docker Desktop)

```powershell
docker compose up -d --build
```

Run database migrations inside the backend container (or locally once PostgreSQL is reachable):

```powershell
cd backend
.\.venv\Scripts\alembic.exe upgrade head
```

### 3. Run Locally Without Full Container Build (Backend + Frontend)

**Backend API:**

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Celery Worker (requires Redis running):**

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
celery -A app.workers.celery_app:celery_app worker --loglevel=info
```

**Frontend Dev Server:**

```powershell
cd frontend
npm run dev
```

Access points:
- Frontend UI: `http://localhost:5173`
- Backend API Docs (Swagger): `http://localhost:8000/docs`
- Backend Health Check: `http://localhost:8000/api/v1/health`
- MinIO Console (when Docker Compose is running): `http://localhost:9001`

---

## Documentation Index

- [Installation Guide](docs/setup/installation-guide.md)
- [System Architecture](docs/architecture/system-architecture.md)
- [Folder Structure & Ownership](docs/development/folder-structure.md)
- [API & Shared Data Contracts](docs/api/api-contracts.md)
- [Four-Member Team Responsibilities](docs/team/team-responsibilities.md)
- [Contributing & Git Workflow](CONTRIBUTING.md)

---

## Troubleshooting

- **Missing `.env` / Settings Validation Error**: FastAPI uses Pydantic `BaseSettings` and fails fast if `SECRET_KEY`, `DATABASE_URL`, `MINIO_ACCESS_KEY`, or `MINIO_SECRET_KEY` are missing. Copy `.env.example` to `.env`.
- **Health endpoint shows `degraded` dependencies**: Ensure Docker Desktop is running and `postgres`, `redis`, and `minio` containers are healthy (`docker compose ps`).
- **CORS errors in browser**: Confirm `CORS_ORIGINS` in `.env` includes `http://localhost:5173`.
