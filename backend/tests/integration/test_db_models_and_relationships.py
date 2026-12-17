"""Integration tests for Phase 2 shared ORM models, UUIDs, relationships, and tenant scoping."""

import uuid

from sqlalchemy.orm import Session

from app.db.models import (
    Conversation,
    Document,
    DocumentChunk,
    KnowledgeBase,
    Message,
    Organization,
    Role,
    User,
)
from app.db.repositories import TenantScopedRepository


def test_all_shared_models_relationships_and_uuid_keys(db_session: Session) -> None:
    org = Organization(name="Acme Corp", slug="acme-corp")
    db_session.add(org)
    db_session.flush()

    role = Role(organization_id=org.id, name="member", description="Standard user")
    db_session.add(role)
    db_session.flush()

    user = User(
        organization_id=org.id,
        email="lead@acme.example",
        full_name="Deepak",
        hashed_password="hashed-placeholder-value",
        role_id=role.id,
    )
    kb = KnowledgeBase(organization_id=org.id, name="Engineering Wiki")
    db_session.add_all([user, kb])
    db_session.flush()

    doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Architecture.pdf",
        storage_key="acme/architecture.pdf",
        content_type="application/pdf",
    )
    db_session.add(doc)
    db_session.flush()

    chunk = DocumentChunk(
        organization_id=org.id,
        document_id=doc.id,
        knowledge_base_id=kb.id,
        chunk_index=0,
        content="Enterprise AI platform database foundation.",
        metadata_json={"page": 1},
        embedding=[0.1, 0.2, 0.3],
    )
    conv = Conversation(
        organization_id=org.id,
        user_id=user.id,
        title="DB Architecture Check",
    )
    db_session.add_all([chunk, conv])
    db_session.flush()

    msg1 = Message(
        organization_id=org.id,
        conversation_id=conv.id,
        role="user",
        content="How is tenant isolation enforced?",
        sequence_number=1,
    )
    msg2 = Message(
        organization_id=org.id,
        conversation_id=conv.id,
        role="assistant",
        content="Every domain table carries organization_id.",
        sequence_number=2,
        sources_json=[{"document_id": str(doc.id), "chunk_index": 0}],
    )
    db_session.add_all([msg1, msg2])
    db_session.commit()
    db_session.refresh(org)

    assert isinstance(org.id, uuid.UUID)
    assert isinstance(conv.id, uuid.UUID)
    assert isinstance(msg1.id, uuid.UUID)
    assert len(org.users) == 1
    assert org.users[0].conversations[0].messages[1].sequence_number == 2
    assert org.knowledge_bases[0].documents[0].chunks[0].embedding == [0.1, 0.2, 0.3]


def test_conversation_and_message_tenant_isolation(db_session: Session) -> None:
    org_a = Organization(name="Org One", slug="org-one")
    org_b = Organization(name="Org Two", slug="org-two")
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email="a@one.example",
        full_name="User A",
        hashed_password="h",
    )
    user_b = User(
        organization_id=org_b.id,
        email="b@two.example",
        full_name="User B",
        hashed_password="h",
    )
    db_session.add_all([user_a, user_b])
    db_session.flush()

    conv_a = Conversation(organization_id=org_a.id, user_id=user_a.id, title="Alpha Chat")
    conv_b = Conversation(organization_id=org_b.id, user_id=user_b.id, title="Beta Chat")
    db_session.add_all([conv_a, conv_b])
    db_session.commit()

    conv_repo = TenantScopedRepository(db_session, Conversation)
    assert conv_repo.get_by_id(org_a.id, conv_a.id) is not None
    assert conv_repo.get_by_id(org_a.id, conv_b.id) is None
    assert [c.title for c in conv_repo.list_by_organization(org_b.id)] == ["Beta Chat"]
