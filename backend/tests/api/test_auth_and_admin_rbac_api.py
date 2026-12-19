"""API tests for Authentication, PATs, Admin Users, Groups, Roles, and Service API Keys."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session
from app.main import app


def test_register_login_refresh_and_profile_lifecycle(db_session: Session) -> None:
    """First user becomes admin, second becomes member; refresh & password changes work."""

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db_session] = _override_db
    try:
        client = TestClient(app)

        # 1. First user becomes admin
        reg1 = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Alice Admin",
                "email": "alice@cube.local",
                "password": "Password123!",
                "organization_name": "Cube Corp",
            },
        )
        assert reg1.status_code == 201, reg1.text
        data1 = reg1.json()["data"]
        assert data1["user"]["role"] == "admin"
        assert data1["user"]["organization_slug"] == "cube-corp"
        access1 = data1["access_token"]
        refresh1 = data1["refresh_token"]

        # 2. Second user joining same org becomes member
        reg2 = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Bob Member",
                "email": "bob@cube.local",
                "password": "Password123!",
                "organization_slug": "cube-corp",
            },
        )
        assert reg2.status_code == 201, reg2.text
        assert reg2.json()["data"]["user"]["role"] == "member"
        access2 = reg2.json()["data"]["access_token"]

        # 3. Duplicate registration rejected
        dup = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Alice Clone",
                "email": "alice@cube.local",
                "password": "Password123!",
                "organization_slug": "cube-corp",
            },
        )
        assert dup.status_code == 400

        # 4. Refresh token works for refresh endpoint, rejected on API routes
        bad_auth = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {refresh1}"})
        assert bad_auth.status_code == 401

        ref = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh1})
        assert ref.status_code == 200
        assert ref.json()["data"]["user"]["email"] == "alice@cube.local"

        # 5. Profile update & password change
        upd = client.patch(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {access1}"},
            json={"full_name": "Alice Principal"},
        )
        assert upd.status_code == 200
        assert upd.json()["data"]["full_name"] == "Alice Principal"

        pw = client.post(
            "/api/v1/auth/password",
            headers={"Authorization": f"Bearer {access1}"},
            json={"current_password": "Password123!", "new_password": "NewPassword456!"},
        )
        assert pw.status_code == 200

        old_login = client.post(
            "/api/v1/auth/login",
            json={"email": "alice@cube.local", "password": "Password123!"},
        )
        assert old_login.status_code == 401

        new_login = client.post(
            "/api/v1/auth/login",
            json={"email": "alice@cube.local", "password": "NewPassword456!"},
        )
        assert new_login.status_code == 200

        # 6. Member cannot call admin endpoints
        forbidden = client.get(
            "/api/v1/admin/users",
            headers={"Authorization": f"Bearer {access2}"},
        )
        assert forbidden.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_pats_groups_users_and_service_keys_rbac(db_session: Session) -> None:
    """Test PATs, service API keys, admin user management, roles, and group memberships."""

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db_session] = _override_db
    try:
        client = TestClient(app)
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Root Admin",
                "email": "root@cube.local",
                "password": "Password123!",
                "organization_name": "Security Org",
            },
        )
        assert reg.status_code == 201
        admin_token = reg.json()["data"]["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # 1. Create and use Personal Access Token
        pat_res = client.post(
            "/api/v1/auth/pats",
            headers=admin_headers,
            json={"name": "CLI Sync Token", "expires_in_days": 30},
        )
        assert pat_res.status_code == 201
        pat_data = pat_res.json()["data"]
        raw_pat = pat_data["raw_token"]
        assert raw_pat.startswith("cube_pat_")

        me_via_pat = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {raw_pat}"})
        assert me_via_pat.status_code == 200
        assert me_via_pat.json()["data"]["email"] == "root@cube.local"

        rev_pat = client.delete(f"/api/v1/auth/pats/{pat_data['id']}", headers=admin_headers)
        assert rev_pat.status_code == 200

        pat_after_revoke = client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {raw_pat}"}
        )
        assert pat_after_revoke.status_code == 401

        # 2. Admin invites user & creates group
        inv = client.post(
            "/api/v1/admin/users",
            headers=admin_headers,
            json={"full_name": "Carol Analyst", "email": "carol@cube.local", "role_name": "editor"},
        )
        assert inv.status_code == 201
        carol = inv.json()["data"]["user"]
        assert carol["role"] == "editor"
        assert inv.json()["data"]["temporary_password"]

        grp = client.post(
            "/api/v1/admin/groups",
            headers=admin_headers,
            json={
                "name": "Engineering",
                "description": "Core R&D team",
                "user_ids": [carol["id"]],
            },
        )
        assert grp.status_code == 201
        assert grp.json()["data"]["member_emails"] == ["carol@cube.local"]

        roles = client.get("/api/v1/admin/roles", headers=admin_headers)
        assert roles.status_code == 200
        role_names = {r["name"] for r in roles.json()["data"]}
        assert {"admin", "editor", "member"}.issubset(role_names)

        # 3. Admin creates and uses Service Account API key
        sk = client.post(
            "/api/v1/admin/service-accounts",
            headers=admin_headers,
            json={"name": "CI Pipeline Key", "role": "admin"},
        )
        assert sk.status_code == 201
        raw_sk = sk.json()["data"]["raw_key"]
        assert raw_sk.startswith("cube_sk_")

        users_via_sk = client.get(
            "/api/v1/admin/users", headers={"Authorization": f"Bearer {raw_sk}"}
        )
        assert users_via_sk.status_code == 200
        assert len(users_via_sk.json()["data"]) == 2
    finally:
        app.dependency_overrides.clear()
