# MinIO Object Storage Configuration

MinIO provides S3-compatible object storage for raw uploaded documents and artifacts.

- **Image**: `alpine/minio:RELEASE.2025-10-15T17-29-55Z` (community Alpine build of the final open-source MinIO release)
- **API Port**: `9000`
- **Web Console Port**: `9001`
- **Default Bucket**: Configured via `MINIO_BUCKET` in `.env` (default: `enterprise-documents`)

## Bucket Initialization

The backend `MinIOStorageService` (`backend/app/services/documents/storage.py`) automatically verifies and creates `MINIO_BUCKET` if it does not exist, avoiding fragile shell-script race conditions during container startup.

## Security & Hardening Note

- Never commit `.env` or `minio_data/` volumes to Git.
- Before production deployment, evaluate community-maintained S3-compatible alternatives (such as Garage or RustFS) or source-built MinIO, as MinIO discontinued official free Docker Hub builds in late 2025.
