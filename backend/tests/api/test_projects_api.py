"""API tests for User Projects: CRUD, files, conversation moves, isolation, and chat context."""

from collections.abc import AsyncIterator

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.dependencies import get_db_session, get_llm_gateway, get_storage_service
from app.core.security import create_access_token
from app.db.models import Document, DocumentChunk, KnowledgeBase, Organization, User
from app.main import app
from app.services.documents.storage import ObjectStorageInterface
from app.services.llm.base import ChatMessage, LLMProviderInterface, LLMResponse
from app.services.llm.gateway import LLMGateway
from app.services.llm.registry import LLMProviderRegistry


class _MemoryStorage(ObjectStorageInterface):
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def ensure_bucket(self) -> None:
        return None

    def upload_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        self.objects[object_key] = data
        return object_key

    def download_bytes(self, object_key: str) -> bytes:
        return self.objects[object_key]

    def delete_object(self, object_key: str) -> None:
        self.objects.pop(object_key, None)

    def check_health(self) -> dict:
        return {"status": "healthy"}


class _RecordingProvider(LLMProviderInterface):
    provider_name = "mock"
    default_model = "test-model"

    def __init__(self) -> None:
        self.seen_messages: list[ChatMessage] = []

    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        self.seen_messages = list(messages)
        return LLMResponse(
            content="Project answer grounded in instructions.",
            model=model or self.default_model,
            provider=self.provider_name,
        )

    async def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        self.seen_messages = list(messages)
        yield "Project answer."

    async def check_health(self) -> dict:
        return {"status": "healthy"}


class _RecordingGateway(LLMGateway):
    def __init__(self) -> None:
        self.recorder = _RecordingProvider()
        registry = LLMProviderRegistry()
        registry.register(self.recorder)
        super().__init__(registry=registry, default_provider_name="mock")

    @property
    def seen_messages(self) -> list[ChatMessage]:
        return self.recorder.seen_messages


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(
        subject=str(user.id),
        claims={"org_id": str(user.organization_id), "role": "member"},
    )
    return {"Authorization": f"Bearer {token}"}


def test_project_crud_file_attach_and_chat_context(db_session: Session) -> None:
    """Create project, attach file, start project chat, move chat, and verify user isolation."""
    org = Organization(name="Proj Org", slug="proj-org")
    db_session.add(org)
    db_session.flush()

    alice = User(
        organization_id=org.id,
        email="alice@proj.local",
        full_name="Alice",
        hashed_password="h",
    )
    bob = User(
        organization_id=org.id,
        email="bob@proj.local",
        full_name="Bob",
        hashed_password="h",
    )
    kb = KnowledgeBase(organization_id=org.id, name="Shared KB")
    db_session.add_all([alice, bob, kb])
    db_session.flush()

    doc = Document(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        title="Q4_Launch_Plan.txt",
        content_type="text/plain",
        storage_key="proj/q4.txt",
        status="indexed",
        chunk_count=1,
    )
    db_session.add(doc)
    db_session.flush()

    chunk = DocumentChunk(
        organization_id=org.id,
        knowledge_base_id=kb.id,
        document_id=doc.id,
        chunk_index=0,
        content="Launch deadline is December 31.",
        embedding=[0.0] * 768,
        embedding_model="local-hash-v1",
    )
    db_session.add(chunk)
    db_session.commit()

    gateway = _RecordingGateway()
    storage = _MemoryStorage()

    app.dependency_overrides[get_db_session] = lambda: db_session
    app.dependency_overrides[get_llm_gateway] = lambda: gateway
    app.dependency_overrides[get_storage_service] = lambda: storage

    try:
        client = TestClient(app)
        alice_h = _auth_header(alice)
        bob_h = _auth_header(bob)

        # 1. Create project with custom instructions
        created = client.post(
            "/api/v1/projects",
            headers=alice_h,
            json={
                "name": "Q4 Product Launch",
                "description": "Launch readiness tracker",
                "instructions": "Always answer in concise executive bullets.",
            },
        )
        assert created.status_code == 201, created.text
        proj_id = created.json()["data"]["project"]["id"]

        # 2. Bob cannot read Alice's project
        bob_get = client.get(f"/api/v1/projects/{proj_id}", headers=bob_h)
        assert bob_get.status_code == 403

        # 3. Attach indexed document into project
        attach = client.post(
            f"/api/v1/projects/{proj_id}/files/attach",
            headers=alice_h,
            json={"document_id": str(doc.id)},
        )
        assert attach.status_code == 201, attach.text
        assert attach.json()["data"]["title"] == "Q4_Launch_Plan.txt"

        # 4. Chat inside project injects instructions + attached file excerpt into LLM prompt
        chat_res = client.post(
            "/api/v1/chat/completions",
            headers=alice_h,
            json={
                "project_id": proj_id,
                "message": "What is our launch deadline?",
                "allow_general_fallback": True,
            },
        )
        assert chat_res.status_code == 200, chat_res.text
        conv_id = chat_res.json()["data"]["conversation_id"]

        system_messages = [m.content for m in gateway.seen_messages if m.role == "system"]
        joined_system = "\n".join(system_messages)
        assert "Always answer in concise executive bullets." in joined_system
        assert "Launch deadline is December 31." in joined_system

        # 5. Remove conversation out to Recents, then delete project
        rem = client.delete(
            f"/api/v1/projects/{proj_id}/conversations/{conv_id}",
            headers=alice_h,
        )
        assert rem.status_code == 200
        assert rem.json()["data"]["project_id"] is None

        move_back = client.post(
            f"/api/v1/projects/{proj_id}/conversations/{conv_id}",
            headers=alice_h,
        )
        assert move_back.status_code == 200
        assert move_back.json()["data"]["project_id"] == proj_id

        delete_res = client.delete(f"/api/v1/projects/{proj_id}", headers=alice_h)
        assert delete_res.status_code == 200

        convs = client.get("/api/v1/chat/conversations", headers=alice_h)
        assert convs.status_code == 200
        assert convs.json()["data"]["items"][0]["project_id"] is None
    finally:
        app.dependency_overrides.clear()
