# Contributing & Team Collaboration Guide

This repository is structured for **4 developers working concurrently** on separate feature modules without architectural conflicts.

---

## 1. Branching Strategy

| Branch | Purpose | Protection |
| --- | --- | --- |
| `main` | Stable release-ready foundation and verified milestones | PR only, requires CI + review |
| `develop` | Shared integration branch | PR only, requires CI + 1 reviewer |
| `feature/backend-core` | Member 1 — AI gateway, RAG, chat, agents, DB core | Active dev branch |
| `feature/frontend` | Member 2 — React UI, pages, state, API integration | Active dev branch |
| `feature/document-processing` | Member 3 — Document upload, parsing, MinIO, Celery, connectors | Active dev branch |
| `feature/security-admin` | Member 4 — Auth, JWT, RBAC, tenant isolation, audit & admin | Active dev branch |

For sub-tasks, branch off your feature branch or `develop` using:
`feature/<module>-<short-slug>` (e.g., `feature/auth-jwt-login`, `feature/rag-pgvector-search`).

---

## 2. Commit Message Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <concise summary>
```

Allowed types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`.
Examples:
- `feat(llm): add OpenAI-compatible provider adapter`
- `fix(auth): enforce organization_id scope on role lookup`
- `docs(api): document document chunk ingestion payload`

---

## 3. Shared Core File Protection

Developers **must not** independently modify shared core files without coordinating with Member 1 and opening a focused PR:

- `docker-compose.yml` and `.env.example`
- `backend/app/main.py`
- `backend/app/core/*`
- `backend/app/db/base.py`, `backend/app/db/session.py`, `backend/app/db/models/__init__.py`
- `backend/app/api/v1/router.py`
- `backend/app/schemas/common.py`, `backend/app/schemas/rag.py`
- `frontend/src/App.jsx`, `frontend/src/services/apiClient.js`
- `docs/api/api-contracts.md`

---

## 4. Pull Request & Code Review Expectations

1. Rebase or merge `develop` into your branch before opening a PR.
2. Ensure all checks pass locally:
   - Backend: `.\.venv\Scripts\ruff.exe check app tests` and `.\.venv\Scripts\pytest.exe -v`
   - Frontend: `npm run lint`, `npm run format:check`, and `npm run build`
3. Use `.github/PULL_REQUEST_TEMPLATE.md` and tag the module owner(s).
4. Never commit `.env`, API keys, passwords, uploaded documents, or local database dumps.
5. Do not bypass `TenantScopedRepository` or write cross-organization queries.

---

## 5. Conflict-Resolution Guidelines

- Keep PRs small and scoped to your assigned module directory (`docs/team/team-responsibilities.md`).
- When Alembic migrations conflict on `down_revision`, pull `develop`, inspect the current `head` via `alembic heads`, and update your new migration's `down_revision` rather than editing merged migrations.
- When API payloads change, update `docs/api/api-contracts.md` first so Member 2 (Frontend) and backend members stay aligned.
