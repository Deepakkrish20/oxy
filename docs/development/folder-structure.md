# Folder Structure & Module Conventions

> **Note**: The monorepo root is the repository root (`OXY/`) rather than nesting a redundant `enterprise-ai-platform/` subdirectory, keeping `.git`, `docker-compose.yml`, and tooling clean at the root.

## Top-Level Layout

```text
OXY/
├── frontend/                  # React + Vite (JavaScript ESM) application (Member 2)
│   ├── public/                # Static public icons/assets
│   ├── src/
│   │   ├── assets/            # Static media assets
│   │   ├── components/
│   │   │   ├── common/        # Cross-cutting components (ErrorBoundary)
│   │   │   ├── layout/        # App shell (AppLayout, Sidebar, Header)
│   │   │   └── ui/            # Reusable UI primitives (LoadingState, ErrorState, StatusBadge)
│   │   ├── constants/         # Route constants and shared frontend enums
│   │   ├── features/          # Feature-sliced UI modules (auth, chat, documents, knowledge-base, agents, admin)
│   │   ├── hooks/             # Reusable TanStack Query & UI hooks
│   │   ├── pages/             # Route-level page components
│   │   ├── routes/            # Route guards (ProtectedRoute)
│   │   ├── services/          # Axios client & API service functions
│   │   ├── store/             # Zustand client state stores
│   │   ├── styles/            # Tailwind CSS v4 entry stylesheet
│   │   ├── utils/             # Frontend environment & formatting helpers
│   │   ├── App.jsx            # Router & QueryClientProvider root
│   │   └── main.jsx           # React DOM mount
│   ├── .env.example
│   ├── eslint.config.js
│   ├── jsconfig.json
│   ├── package.json
│   └── vite.config.js
│
├── backend/                   # Python 3.13 + FastAPI backend
│   ├── app/
│   │   ├── api/
│   │   │   ├── dependencies/  # Shared FastAPI dependencies (DB, storage, auth)
│   │   │   └── v1/
│   │   │       ├── endpoints/ # Thin HTTP route handlers (no business logic)
│   │   │       └── router.py  # Central v1 router registration
│   │   ├── core/              # Settings, structured logging, exceptions, JWT/password security
│   │   ├── db/
│   │   │   ├── models/        # SQLAlchemy 2.x ORM models
│   │   │   ├── repositories/  # Tenant-scoped data access repositories
│   │   │   ├── base.py        # DeclarativeBase + UUID/Timestamp/TenantScoped mixins
│   │   │   ├── session.py     # Engine, pooling, get_db, DB health check
│   │   │   └── types.py       # EmbeddingVector TypeDecorator (pgvector / JSON test fallback)
│   │   ├── schemas/           # Pydantic request/response and cross-module DTOs
│   │   ├── services/          # Domain services (auth, chat, llm, documents, rag, embeddings, connectors, knowledge_base, agents)
│   │   ├── utils/             # Shared backend utilities (Redis health check)
│   │   ├── workers/           # Celery application & async tasks
│   │   └── main.py            # FastAPI application factory & middleware
│   ├── migrations/            # Alembic migration scripts
│   ├── tests/                 # Pytest unit, integration, and API tests
│   ├── .env.example
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── requirements.txt
│
├── infrastructure/
│   ├── database/              # PostgreSQL init SQL (pgvector extension)
│   ├── docker/                # Backend & Frontend Dockerfiles
│   ├── minio/                 # MinIO configuration notes
│   └── redis/                 # Redis broker/cache configuration
│
├── docs/                      # Architecture, API contracts, setup, development, team docs
├── scripts/                   # PowerShell setup, database, and dev helper scripts
├── .github/                   # CI workflows, PR template, CODEOWNERS
├── docker-compose.yml
├── .env.example
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

## File Creation Conventions

1. **Backend**: Keep route handlers thin (`app/api/v1/endpoints/`), validate inputs/outputs with Pydantic (`app/schemas/`), put business rules in `app/services/`, and put database queries in `app/db/repositories/`.
2. **Frontend**: Place feature-specific components and hooks inside `frontend/src/features/<feature>/`, shared UI primitives in `src/components/ui/`, and API calls in `src/services/`.
3. **No TypeScript**: Frontend uses ES Module JavaScript (`.js` / `.jsx`).
