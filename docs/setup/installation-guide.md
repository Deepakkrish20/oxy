# Installation & Environment Setup Guide

## 1. Prerequisites Inventory (Current Machine Audit)

| Prerequisite | Purpose | Status on This Machine | Official Link |
| --- | --- | --- | --- |
| **Git** | Version control and 4-member branching | Installed (`2.50.0.windows.1`) | https://git-scm.com/downloads |
| **Node.js LTS** | Frontend build runtime (`Vite`, ESLint) | Installed (`v22.14.0`) | https://nodejs.org/ |
| **npm** | Frontend package management | Installed (`10.9.2`) | Bundled with Node.js |
| **Python 3.12+** | FastAPI backend & Celery runtime | Installed (`3.13.2`) | https://www.python.org/downloads/ |
| **Python `venv`** | Isolated backend dependencies | Available (`python -m venv`) | Built into Python |
| **Docker Desktop** | Runs PostgreSQL (`pgvector`), Redis, MinIO | **Missing** (needs installation) | https://www.docker.com/products/docker-desktop/ |
| **Docker Compose** | Multi-container orchestration | **Missing** (bundled with Docker Desktop) | Included in Docker Desktop |
| **VS Code** | Recommended code editor | Installed (Cursor CLI also on `PATH`) | https://code.visualstudio.com/ |
| **PostgreSQL `psql`** | Optional local DB CLI | Installed (`16.14` in `C:\Program Files\PostgreSQL\16\bin`, not on `PATH`) | https://www.postgresql.org/download/ |
| **Ollama** *(Optional)* | Local open-source LLM inference | Not installed (optional) | https://ollama.com/download |

---

## 2. Installing Missing Prerequisites

> **Permissions Note**: Installing Docker Desktop on Windows requires **Administrator** privileges (WSL 2 / Hyper-V features and Docker service registration). Standard user `winget` or local Python/Node setups do not require admin once runtimes are installed.

### Windows (PowerShell)

```powershell
# Docker Desktop (includes Docker Compose v2) - Administrator prompt may appear
winget install --id Docker.DockerDesktop -e

# Optional: Ollama for local LLMs (no paid API keys needed)
winget install --id Ollama.Ollama -e
```

After installing Docker Desktop:
1. Launch **Docker Desktop** and wait until the engine reports **Running**.
2. Verify in PowerShell:
   ```powershell
   docker --version
   docker compose version
   ```

### macOS / Linux Equivalent

```bash
# macOS (Homebrew)
brew install git node python@3.13
brew install --cask docker

# Ubuntu / Debian
sudo apt update && sudo apt install -y git python3.13 python3.13-venv postgresql-client
# Install Node.js 22 LTS and Docker Engine from official repositories
```

---

## 3. Repository & Dependency Setup

### Clone & Environment Templates

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

### Backend Virtual Environment (Python)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Verify backend lint & tests:

```powershell
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\pytest.exe -v
```

### Frontend Dependencies (Node.js)

```powershell
cd frontend
npm install
npm run lint
npm run build
```

---

## 4. Infrastructure Startup & Verification (Requires Docker Desktop)

```powershell
# Start PostgreSQL (pgvector), Redis, MinIO, Backend, Celery Worker, and Frontend
docker compose up -d --build

# Check container health
docker compose ps

# Apply database migrations
docker compose exec backend alembic upgrade head

# Verify Celery worker executes test task
docker compose exec backend python -c "from app.workers.tasks import verify_worker_task; print(verify_worker_task.delay('setup-check').get(timeout=15))"
```

---

## 5. Troubleshooting

- **`docker` is not recognized**: Install Docker Desktop, restart your terminal, and ensure Docker Desktop is running.
- **Python `venv` script execution blocked on Windows**: Run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` or invoke `.\.venv\Scripts\python.exe` directly without activating.
- **Port conflicts (`5432`, `6379`, `9000`, `8000`, `5173`)**: Adjust port variables in root `.env` (e.g., `POSTGRES_PORT=5433`) if local PostgreSQL 16 is already occupying port `5432`.
