"""API tests for tenant-scoped Multi-LLM Provider CRUD, masking, isolation, and catalog."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.core.security import create_access_token
from app.db.models import LLMProviderConfig, Organization, User
from app.main import app


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


def _seed_orgs(db_session: Session) -> tuple[User, User]:
    org_a = Organization(name="Org Alpha LLM", slug=f"llm-a-{uuid.uuid4().hex[:6]}")
    org_b = Organization(name="Org Beta LLM", slug=f"llm-b-{uuid.uuid4().hex[:6]}")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email="admin.a@llm.example",
        full_name="Admin A",
        hashed_password="h",
    )
    user_b = User(
        organization_id=org_b.id,
        email="admin.b@llm.example",
        full_name="Admin B",
        hashed_password="h",
    )
    db_session.add_all([user_a, user_b])
    db_session.commit()
    return user_a, user_b


def test_llm_provider_crud_encryption_masking_and_tenant_isolation(db_session: Session) -> None:
    user_a, user_b = _seed_orgs(db_session)
    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)
        headers_a = _auth_header(user_a)
        headers_b = _auth_header(user_b)

        raw_secret = "gsk_super_secret_token_9876"
        create_resp = client.post(
            "/api/v1/llm-providers",
            headers=headers_a,
            json={
                "name": "Groq Fast",
                "provider_type": "groq",
                "api_key": raw_secret,
                "default_model": "llama-3.1-8b-instant",
                "available_models": ["llama-3.1-8b-instant", "mixtral-8x7b-32768"],
                "priority": 10,
                "is_default": True,
            },
        )
        assert create_resp.status_code == 201
        p1 = create_resp.json()["data"]
        assert p1["has_api_key"] is True
        assert p1["masked_api_key"] == "gsk...9876"
        assert raw_secret not in create_resp.text

        # Confirm secret is encrypted at rest in database
        db_row = db_session.query(LLMProviderConfig).filter_by(id=uuid.UUID(p1["id"])).one()
        assert db_row.encrypted_api_key is not None
        assert db_row.encrypted_api_key != raw_secret

        # Duplicate name rejected with 409
        dup_resp = client.post(
            "/api/v1/llm-providers",
            headers=headers_a,
            json={
                "name": "Groq Fast",
                "provider_type": "groq",
                "default_model": "llama-3.1-8b-instant",
            },
        )
        assert dup_resp.status_code == 409

        # Second default provider clears is_default on first
        create_second = client.post(
            "/api/v1/llm-providers",
            headers=headers_a,
            json={
                "name": "OpenRouter Free",
                "provider_type": "openrouter",
                "api_key": "or_key_1234567890",
                "default_model": "meta-llama/llama-3.1-8b-instruct:free",
                "is_default": True,
            },
        )
        assert create_second.status_code == 201
        p2_id = create_second.json()["data"]["id"]

        listed = client.get("/api/v1/llm-providers", headers=headers_a).json()["data"]
        by_id = {item["id"]: item for item in listed}
        assert by_id[p1["id"]]["is_default"] is False
        assert by_id[p2_id]["is_default"] is True

        # Cross-tenant isolation prevents B from reading/updating/deleting A's provider
        assert client.get("/api/v1/llm-providers", headers=headers_b).json()["data"] == []
        assert (
            client.patch(
                f"/api/v1/llm-providers/{p2_id}",
                headers=headers_b,
                json={"name": "Hijacked"},
            ).status_code
            == 404
        )
        assert (
            client.delete(
                f"/api/v1/llm-providers/{p2_id}",
                headers=headers_b,
            ).status_code
            == 404
        )

        # Catalog returns active DB models without exposing secrets
        catalog_resp = client.get("/api/v1/llm-providers/models", headers=headers_a)
        assert catalog_resp.status_code == 200
        catalog = catalog_resp.json()["data"]
        assert catalog["default_provider"] == "openrouter"
        assert catalog["default_model"] == "meta-llama/llama-3.1-8b-instruct:free"
        model_names = {m["model_name"] for m in catalog["models"]}
        assert "llama-3.1-8b-instant" in model_names
        assert "mixtral-8x7b-32768" in model_names
        assert raw_secret not in catalog_resp.text

        # Delete provider cleanly
        del_resp = client.delete(f"/api/v1/llm-providers/{p1['id']}", headers=headers_a)
        assert del_resp.status_code == 200
        assert del_resp.json()["data"]["status"] == "deleted"
    finally:
        app.dependency_overrides.clear()
