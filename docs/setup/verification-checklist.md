# Setup Verification Checklist

Use this checklist to validate a fresh developer workstation or CI environment.

## 1. Frontend Checks
- [ ] `npm install` completes cleanly in `frontend/`
- [ ] `npm run lint` passes with 0 errors
- [ ] `npm run format:check` passes
- [ ] `npm run build` produces a clean `frontend/dist/` production bundle
- [ ] `npm run dev` starts Vite on `http://localhost:5173` and renders the App Shell & Navigation

## 2. Backend Checks
- [ ] Python virtual environment (`backend/.venv`) created and dependencies installed (`pip install -r requirements.txt`)
- [ ] `ruff check app tests` passes with 0 errors
- [ ] `pytest -v` passes all unit, integration, and API tests
- [ ] `uvicorn app.main:app --port 8000` starts without configuration errors
- [ ] `GET /api/v1/health` returns `200 OK` with `X-Request-ID` header

## 3. Infrastructure Checks (Requires Docker Desktop)
- [ ] `docker compose up -d` starts `postgres`, `redis`, and `minio` cleanly
- [ ] PostgreSQL starts and `pgvector` extension (`vector`) is installed (`SELECT extname FROM pg_extension WHERE extname = 'vector';`)
- [ ] `alembic upgrade head` applies `0001_initial_foundation` on PostgreSQL
- [ ] Redis responds to `PING`
- [ ] MinIO API (`:9000`) and Console (`:9001`) are reachable
- [ ] Celery worker connects to Redis and executes `verify_worker_task`
- [ ] Named volumes (`postgres_data`, `redis_data`, `minio_data`) persist data across `docker compose down` / `up`

## 4. End-to-End Integration Checks
- [ ] Frontend Dashboard (`/`) fetches `/api/v1/health` via Axios + TanStack Query without CORS errors
- [ ] Backend connects to PostgreSQL, Redis, and MinIO and reports `"healthy"` for all three dependencies
