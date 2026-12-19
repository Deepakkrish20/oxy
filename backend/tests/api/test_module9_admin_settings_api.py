"""API tests for Module 9 Workspace Settings, Model Roles, Web Search, and LiteLLM/LM Studio."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.core.security import create_access_token
from app.db.models import Organization, User
from app.main import app


def _headers(user: User, role: str) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": role},
    )
    return {"Authorization": f"Bearer {token}"}


def test_workspace_settings_and_litellm_provider_crud(db_session: Session) -> None:
    """Admins manage model roles, web search secrets, chat prefs, and LiteLLM providers."""
    org = Organization(name="Config Org", slug="config-org")
    db_session.add(org)
    db_session.flush()

    admin = User(
        organization_id=org.id,
        email="admin@cfg.local",
        full_name="Admin User",
        hashed_password="h",
    )
    member = User(
        organization_id=org.id,
        email="member@cfg.local",
        full_name="Member User",
        hashed_password="h",
    )
    db_session.add_all([admin, member])
    db_session.commit()

    app.dependency_overrides[get_db_session] = lambda: db_session
    try:
        client = TestClient(app)
        admin_h = _headers(admin, "admin")
        member_h = _headers(member, "member")

        # 1. Member cannot write admin workspace settings
        denied = client.get("/api/v1/admin/workspace-settings", headers=member_h)
        assert denied.status_code == 403

        # 2. Admin saves model roles, web search key (masked in GET), and chat prefs
        patch = client.patch(
            "/api/v1/admin/workspace-settings",
            headers=admin_h,
            json={
                "models": {
                    "default_provider": "ollama",
                    "default_model": "llama3.2:1b",
                    "auto_mode": True,
                    "reasoning_override_enabled": True,
                    "temperature_override_enabled": False,
                    "chat_naming_model": "ollama::llama3.2:1b",
                    "search_decision_model": "ollama::llama3.2:1b",
                },
                "web_search": {
                    "web_search_enabled": True,
                    "active_provider": "tavily",
                    "tavily_api_key": "tvly-secret-12345678",
                    "allowed_domains": ["docs.python.org"],
                },
                "chat_preferences": {
                    "default_stream_enabled": True,
                    "default_allow_general_fallback": False,
                    "user_file_max_upload_size_mb": 40,
                    "retention_days": 90,
                    "default_system_prompt": "Always verify citations.",
                },
            },
        )
        assert patch.status_code == 200, patch.text
        data = patch.json()["data"]
        assert data["models"]["auto_mode"] is True
        assert data["models"]["temperature_override_enabled"] is False
        assert data["web_search"]["has_tavily_api_key"] is True
        assert "tvly-secret" not in (data["web_search"]["masked_tavily_api_key"] or "")
        assert data["chat_preferences"]["user_file_max_upload_size_mb"] == 40

        # 3. Member can read public workspace flags cleanly without secrets
        pub = client.get("/api/v1/workspace-settings/public", headers=member_h)
        assert pub.status_code == 200
        pub_data = pub.json()["data"]
        assert pub_data["auto_mode"] is True
        assert pub_data["temperature_override_enabled"] is False
        assert pub_data["web_search_enabled"] is True

        # 4. LiteLLM Proxy provider saves cleanly via /llm-providers
        prov_res = client.post(
            "/api/v1/llm-providers",
            headers=admin_h,
            json={
                "name": "litellm_gateway",
                "provider_type": "litellm_proxy",
                "base_url": "http://localhost:4000/v1",
                "default_model": "gpt-4o-mini",
                "is_default": False,
            },
        )
        assert prov_res.status_code == 201, prov_res.text
        assert prov_res.json()["data"]["provider_type"] == "litellm_proxy"

        # 5. Test Web Search key check
        ws_test = client.post(
            "/api/v1/admin/workspace-settings/web-search/test",
            headers=admin_h,
            json={"provider": "tavily"},
        )
        assert ws_test.status_code == 200
        assert ws_test.json()["data"]["healthy"] is True
    finally:
        app.dependency_overrides.clear()
