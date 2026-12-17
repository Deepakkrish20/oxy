<#
.SYNOPSIS
    Verifies PostgreSQL connectivity and pgvector extension availability inside Docker Compose.
#>
$ErrorActionPreference = "Stop"

Write-Host "Checking PostgreSQL and pgvector extension via Docker Compose..." -ForegroundColor Cyan
docker compose exec -T postgres psql -U $env:POSTGRES_USER -d $env:POSTGRES_DB -c "SELECT version(); SELECT extname, extversion FROM pg_extension WHERE extname = 'vector';"
