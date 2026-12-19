"""Pytest configuration and shared fixtures for isolated backend tests."""

import os

# Configure safe isolated test environment before importing application settings
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("SECRET_KEY", "test-secret-key-at-least-32-chars-long")
os.environ.setdefault("DATABASE_URL", "sqlite+pysqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/0")
os.environ.setdefault("MINIO_ENDPOINT", "localhost:9000")
os.environ.setdefault("MINIO_ACCESS_KEY", "test-minio-key")
os.environ.setdefault("MINIO_SECRET_KEY", "test-minio-secret")
os.environ.setdefault("MINIO_BUCKET", "test-bucket")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")
os.environ.setdefault("EMBEDDING_PROVIDER", "local_hash")
os.environ.setdefault("EMBEDDING_MODEL_NAME", "local-hash-v1")
os.environ.setdefault("EMBEDDING_DIMENSIONS", "768")
os.environ.setdefault("RAG_MIN_SIMILARITY_SCORE", "0.25")
os.environ.setdefault("ALLOW_UNAUTHENTICATED_DEV_CONTEXT", "false")

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.db.models  # noqa: F401
from app.db.base import Base


@pytest.fixture()
def db_session() -> Session:
    """Provide an isolated in-memory SQLite session with all foundation tables."""
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()
