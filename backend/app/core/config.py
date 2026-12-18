"""Application settings loaded and validated from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    """Typed, environment-driven configuration for the FastAPI backend."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Application
    APP_NAME: str = "Enterprise AI Knowledge Platform"
    APP_VERSION: str = "0.1.0"
    APP_ENV: Literal["development", "test", "production"] = "development"
    DEBUG: bool = False
    LOG_LEVEL: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"

    # URLs & CORS
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Security & JWT (Required via environment; no insecure production fallback)
    SECRET_KEY: str = Field(..., min_length=16, description="Signing secret for JWT tokens")
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=30, ge=1)
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=7, ge=1)
    ALLOW_UNAUTHENTICATED_DEV_CONTEXT: bool = Field(
        default=False,
        description=(
            "Development-only toggle allowing unauthenticated requests to resolve a local dev "
            "organization/user until auth endpoints are implemented."
        ),
    )

    # Database (PostgreSQL + pgvector)
    DATABASE_URL: str = Field(..., min_length=1, description="SQLAlchemy database URL")
    DB_POOL_SIZE: int = Field(default=10, ge=1)
    DB_MAX_OVERFLOW: int = Field(default=20, ge=0)

    # Redis & Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/1"

    # MinIO S3-compatible Object Storage
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = Field(..., min_length=1, description="MinIO access key")
    MINIO_SECRET_KEY: str = Field(..., min_length=1, description="MinIO secret key")
    MINIO_BUCKET: str = "enterprise-documents"
    MINIO_USE_SSL: bool = False

    # Optional AI Provider Gateway
    OPTIONAL_AI_PROVIDER: Literal[
        "none", "ollama", "gemini", "openai_compatible", "anthropic_compatible"
    ] = "none"
    OPTIONAL_MODEL_NAME: str = ""
    LLM_TIMEOUT_SECONDS: float = Field(default=60.0, ge=1.0)
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    GEMINI_API_KEY: str = ""
    GEMINI_BASE_URL: str = "https://generativelanguage.googleapis.com/v1beta"
    OPENAI_COMPATIBLE_API_KEY: str = ""
    OPENAI_COMPATIBLE_BASE_URL: str = ""
    ANTHROPIC_COMPATIBLE_API_KEY: str = ""
    ANTHROPIC_COMPATIBLE_BASE_URL: str = "https://api.anthropic.com"

    # Embedding & Vector Search Foundation
    EMBEDDING_PROVIDER: Literal["none", "local_hash", "ollama"] = "local_hash"
    EMBEDDING_MODEL_NAME: str = "local-hash-v1"
    EMBEDDING_DIMENSIONS: int = Field(default=768, ge=1, le=4096)
    EMBEDDING_TIMEOUT_SECONDS: float = Field(default=30.0, ge=1.0)
    RAG_MIN_SIMILARITY_SCORE: float = Field(default=0.25, ge=-1.0, le=1.0)
    RAG_HISTORY_MESSAGES: int = Field(default=8, ge=0, le=30)

    # Document Upload & Parsing
    MAX_UPLOAD_SIZE_BYTES: int = Field(default=25 * 1024 * 1024, ge=1024)
    CHUNK_SIZE_CHARS: int = Field(default=1000, ge=100)
    CHUNK_OVERLAP_CHARS: int = Field(default=200, ge=0)

    @field_validator("ALLOW_UNAUTHENTICATED_DEV_CONTEXT")
    @classmethod
    def forbid_unauthenticated_dev_context_outside_dev(cls, value: bool, info) -> bool:
        """Fail closed so unauthenticated dev mode cannot be enabled outside development."""
        app_env = info.data.get("APP_ENV", "development")
        if value and app_env != "development":
            raise ValueError(
                "ALLOW_UNAUTHENTICATED_DEV_CONTEXT is only permitted when APP_ENV='development'."
            )
        return value

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key_for_production(cls, value: str, info) -> str:
        """Prevent running production with placeholder secret keys."""
        app_env = info.data.get("APP_ENV", "development")
        if app_env == "production" and "replace-with" in value.lower():
            raise ValueError(
                "SECRET_KEY must be replaced with a secure random value in production."
            )
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS_ORIGINS into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance; fails fast with clear message if misconfigured."""
    return Settings()
