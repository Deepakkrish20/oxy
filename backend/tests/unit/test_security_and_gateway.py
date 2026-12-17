"""Unit tests for security helpers, LLM gateway configuration, and shared chunk DTOs."""

import uuid

import pytest

from app.core.config import Settings
from app.core.exceptions import AppException, UnauthorizedException
from app.core.security import create_access_token, decode_token, hash_password, verify_password
from app.schemas.rag import DocumentChunkDTO
from app.services.llm.gateway import LLMGateway


def test_password_hashing_and_verification() -> None:
    hashed = hash_password("StrongEnterprisePass!2026")
    assert hashed != "StrongEnterprisePass!2026"
    assert verify_password("StrongEnterprisePass!2026", hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_jwt_roundtrip_and_invalid_token() -> None:
    user_id = str(uuid.uuid4())
    org_id = str(uuid.uuid4())
    token = create_access_token(subject=user_id, claims={"org_id": org_id})
    payload = decode_token(token)
    assert payload["sub"] == user_id
    assert payload["org_id"] == org_id
    assert payload["type"] == "access"

    with pytest.raises(UnauthorizedException):
        decode_token("not-a-valid-jwt")


def test_llm_gateway_requires_configured_provider() -> None:
    settings = Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
        OPTIONAL_AI_PROVIDER="none",
    )
    gateway = LLMGateway(settings=settings)
    with pytest.raises(AppException) as exc_info:
        gateway.get_provider()
    assert exc_info.value.code == "LLM_PROVIDER_NOT_CONFIGURED"


def test_document_chunk_dto_contract() -> None:
    chunk = DocumentChunkDTO(
        document_id=uuid.uuid4(),
        organization_id=uuid.uuid4(),
        knowledge_base_id=uuid.uuid4(),
        chunk_index=0,
        content="Enterprise RAG architecture chunk.",
        metadata={"page": 1, "source": "handbook.pdf"},
    )
    assert chunk.chunk_index == 0
    assert chunk.embedding is None
