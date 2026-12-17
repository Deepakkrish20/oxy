"""Integration tests verifying organization-level tenant isolation."""

from sqlalchemy.orm import Session

from app.db.models import KnowledgeBase, Organization
from app.db.repositories import TenantScopedRepository


def test_tenant_scoped_repository_isolates_organizations(db_session: Session) -> None:
    org_a = Organization(name="Org Alpha", slug="org-alpha")
    org_b = Organization(name="Org Beta", slug="org-beta")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    kb_a = KnowledgeBase(organization_id=org_a.id, name="Alpha Docs")
    kb_b = KnowledgeBase(organization_id=org_b.id, name="Beta Docs")
    db_session.add_all([kb_a, kb_b])
    db_session.commit()

    repo = TenantScopedRepository(db_session, KnowledgeBase)

    assert repo.get_by_id(org_a.id, kb_a.id) is not None
    assert repo.get_by_id(org_a.id, kb_b.id) is None
    assert [kb.name for kb in repo.list_by_organization(org_a.id)] == ["Alpha Docs"]
    assert [kb.name for kb in repo.list_by_organization(org_b.id)] == ["Beta Docs"]
