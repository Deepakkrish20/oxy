"""Module 15 E2E API tests: Security Hardening, RBAC Roles, Policy Enforcement & Audit Logs."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.main import app


def test_module15_security_hardening_rbac_and_audit_logs(db_session: Session) -> None:
    """Verify Security Hardening enforcement, custom RBAC roles, and Audit Log telemetry."""

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db_session] = _override_db

    try:
        with TestClient(app) as client:
            # 1. Bootstrap first admin user (creates workspace)
            reg_admin = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Sec Admin",
                    "email": "admin@acme-sec.test",
                    "password": "Password123!",
                    "organization_name": "Acme Security Org",
                },
            )
            assert reg_admin.status_code == 201
            admin_token = reg_admin.json()["data"]["access_token"]
            org_slug = reg_admin.json()["data"]["user"]["organization_slug"]
            admin_headers = {"Authorization": f"Bearer {admin_token}"}

            # 2. Configure Security Hardening (complexity + domain allowlist)
            sec_get = client.get("/api/v1/admin/security", headers=admin_headers)
            assert sec_get.status_code == 200
            assert sec_get.json()["data"]["ssrf_protection_level"] == "validate_all"

            sec_patch = client.patch(
                "/api/v1/admin/security",
                headers=admin_headers,
                json={
                    "valid_email_domains": ["acme-sec.test"],
                    "password_min_length": 10,
                    "password_require_uppercase": True,
                    "password_require_digit": True,
                    "password_require_special_char": True,
                    "ssrf_protection_level": "validate_llm",
                },
            )
            assert sec_patch.status_code == 200
            assert sec_patch.json()["data"]["valid_email_domains"] == ["acme-sec.test"]
            assert sec_patch.json()["data"]["password_min_length"] == 10

            # 3. Verify Policy Enforcement during registration:
            #    (a) blocked disallowed email domain
            bad_domain = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Outsider",
                    "email": "outsider@gmail.com",
                    "password": "StrongPass9!",
                    "organization_slug": org_slug,
                },
            )
            assert bad_domain.status_code == 400

            #    (b) blocked weak password (missing special char / uppercase / length)
            weak_pw = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Weak User",
                    "email": "member@acme-sec.test",
                    "password": "lowercaseonly",
                    "organization_slug": org_slug,
                },
            )
            assert weak_pw.status_code == 400

            #    (c) compliant registration succeeds as member
            good_member = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Valid Member",
                    "email": "member@acme-sec.test",
                    "password": "StrongPass9!",
                    "organization_slug": org_slug,
                },
            )
            assert good_member.status_code == 201
            member_token = good_member.json()["data"]["access_token"]
            member_headers = {"Authorization": f"Bearer {member_token}"}

            #    (d) invite-only blocks next self-signup
            client.patch(
                "/api/v1/admin/security",
                headers=admin_headers,
                json={"invite_only_enabled": True},
            )
            blocked_signup = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Blocked Signup",
                    "email": "blocked@acme-sec.test",
                    "password": "StrongPass9!",
                    "organization_slug": org_slug,
                },
            )
            assert blocked_signup.status_code == 403

            # 4. Non-admin member cannot call security or audit admin endpoints
            assert client.get("/api/v1/admin/security", headers=member_headers).status_code == 403
            assert client.get("/api/v1/admin/audit-logs", headers=member_headers).status_code == 403

            # 5. Custom RBAC role creation + permission update
            role_create = client.post(
                "/api/v1/admin/roles",
                headers=admin_headers,
                json={
                    "name": "security_auditor",
                    "description": "Read-only compliance reviewer",
                    "permissions": ["documents:read", "audit:read"],
                },
            )
            assert role_create.status_code == 201
            role_id = role_create.json()["data"]["id"]
            assert role_create.json()["data"]["name"] == "security_auditor"

            role_patch = client.patch(
                f"/api/v1/admin/roles/{role_id}",
                headers=admin_headers,
                json={"permissions": ["documents:read", "audit:read", "chat:use"]},
            )
            assert role_patch.status_code == 200
            assert "chat:use" in role_patch.json()["data"]["permissions"]

            # 6. Audit logs status, filtering, and CSV export
            status_res = client.get("/api/v1/admin/audit-logs/status", headers=admin_headers)
            assert status_res.status_code == 200
            assert status_res.json()["data"]["enabled"] is True
            assert status_res.json()["data"]["total_events_24h"] >= 4

            logs_res = client.get(
                "/api/v1/admin/audit-logs?category=configuration",
                headers=admin_headers,
            )
            assert logs_res.status_code == 200
            actions = [ev["action"] for ev in logs_res.json()["data"]["items"]]
            assert "security_policy.updated" in actions

            rbac_logs = client.get(
                "/api/v1/admin/audit-logs?category=user_and_group_management",
                headers=admin_headers,
            )
            assert rbac_logs.status_code == 200
            rbac_actions = [ev["action"] for ev in rbac_logs.json()["data"]["items"]]
            assert "role.created" in rbac_actions
            assert "role.permissions_updated" in rbac_actions

            csv_res = client.get("/api/v1/admin/audit-logs/export?days=7", headers=admin_headers)
            assert csv_res.status_code == 200
            assert "timestamp,category,action,actor_email" in csv_res.text
            assert "security_policy.updated" in csv_res.text
    finally:
        app.dependency_overrides.clear()
