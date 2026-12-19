"""Module 12 API tests: Slash Skills, Action/MCP Integrations, and Studio Agents."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.core.security import create_access_token
from app.db.models import KnowledgeBase, Organization, User
from app.main import app


def _auth_headers(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "admin"},
    )
    return {"Authorization": f"Bearer {token}"}


def test_module12_skills_integrations_and_enhanced_agents(db_session: Session) -> None:
    """Verify Skills CRUD/import, OpenAPI/MCP Integration CRUD+probe, and Studio Agent fields."""
    org = Organization(name="Module 12 Org", slug="m12-org")
    db_session.add(org)
    db_session.flush()

    user = User(
        organization_id=org.id,
        email="builder@m12.test",
        full_name="Studio Builder",
        hashed_password="x",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Product Docs", description="Docs")
    db_session.add_all([user, kb])
    db_session.commit()

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db_session] = _override_db
    headers = _auth_headers(user)

    try:
        with TestClient(app) as client:
            # 1. Create custom Skill + import SKILL.md + confirm /chat/skills surfaces it
            skill_res = client.post(
                "/api/v1/skills",
                headers=headers,
                json={
                    "name": "Incident Postmortem",
                    "slug": "/postmortem",
                    "description": "Summarize root cause, blast radius, and follow-up actions.",
                    "instructions_markdown": "## Format\n1. Impact\n2. Timeline\n3. Action Items",
                    "is_public": True,
                },
            )
            assert skill_res.status_code == 200
            skill_id = skill_res.json()["data"]["id"]
            assert skill_res.json()["data"]["slug"] == "postmortem"

            md_res = client.post(
                "/api/v1/skills/import-markdown",
                headers=headers,
                json={
                    "markdown_content": (
                        "---\nname: RFC Reviewer\nslug: rfc-review\n"
                        "description: Critique architecture RFCs\n---\nCheck security and scale."
                    )
                },
            )
            assert md_res.status_code == 200
            assert md_res.json()["data"]["slug"] == "rfc-review"

            chat_skills = client.get("/api/v1/chat/skills", headers=headers)
            assert chat_skills.status_code == 200
            slugs = {item["slug"] for item in chat_skills.json()["data"]}
            assert {"postmortem", "rfc-review", "summarize"}.issubset(slugs)

            # 2. OpenAPI Integration CRUD + Probe spec parsing + masked secret
            openapi_spec = {
                "openapi": "3.0.0",
                "paths": {
                    "/v1/tickets": {
                        "get": {"operationId": "list_tickets", "summary": "List Jira tickets"},
                        "post": {"operationId": "create_ticket", "summary": "Create ticket"},
                    }
                },
            }
            int_res = client.post(
                "/api/v1/integrations",
                headers=headers,
                json={
                    "name": "Jira REST API",
                    "kind": "openapi",
                    "description": "Issue tracking operations",
                    "endpoint_url": "https://api.example.com",
                    "auth_type": "bearer",
                    "auth_secret": "super-secret-token-9999",
                    "openapi_spec_json": openapi_spec,
                },
            )
            assert int_res.status_code == 200
            int_data = int_res.json()["data"]
            int_id = int_data["id"]
            assert int_data["has_secret"] is True
            assert "super-secret" not in (int_data["masked_secret"] or "")
            assert len(int_data["discovered_tools"]) == 2

            probe_res = client.post(
                f"/api/v1/integrations/{int_id}/probe",
                headers=headers,
            )
            assert probe_res.status_code == 200
            assert probe_res.json()["data"]["reachable"] is True
            assert len(probe_res.json()["data"]["discovered_tools"]) == 2

            # 3. Document Set + Enhanced Agent binding Skills, Integrations, Starters, Priority
            ds_res = client.post(
                "/api/v1/document-sets",
                headers=headers,
                json={"name": "Docs Bundle", "knowledge_base_ids": [str(kb.id)]},
            )
            assert ds_res.status_code == 200
            ds_id = ds_res.json()["data"]["id"]

            ag_res = client.post(
                "/api/v1/agents",
                headers=headers,
                json={
                    "name": "Site Reliability Copilot",
                    "description": "Helps triage production incidents cleanly.",
                    "system_prompt": "You are an SRE specialist.",
                    "knowledge_base_ids": [str(kb.id)],
                    "document_set_ids": [ds_id],
                    "skill_ids": [skill_id],
                    "integration_ids": [int_id],
                    "starter_prompts": ["Draft postmortem for last alert"],
                    "is_featured": True,
                    "is_public": True,
                    "display_priority": 1,
                },
            )
            assert ag_res.status_code == 200
            ag_data = ag_res.json()["data"]
            ag_id = ag_data["id"]
            assert ag_data["is_featured"] is True
            assert ag_data["starter_prompts"] == ["Draft postmortem for last alert"]
            assert ag_data["skill_ids"] == [skill_id]
            assert ag_data["integration_ids"] == [int_id]
            assert ag_data["document_set_ids"] == [ds_id]

            prio_res = client.patch(
                "/api/v1/agents/priorities",
                headers=headers,
                json={"priorities": {ag_id: 5}},
            )
            assert prio_res.status_code == 200
            assert prio_res.json()["data"][ag_id] == 5

            # Cleanup
            assert client.delete(f"/api/v1/skills/{skill_id}", headers=headers).status_code == 200
            assert (
                client.delete(f"/api/v1/integrations/{int_id}", headers=headers).status_code == 200
            )
    finally:
        app.dependency_overrides.clear()
