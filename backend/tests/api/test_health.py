"""API endpoint tests using FastAPI TestClient (backed by HTTPX)."""

from fastapi.testclient import TestClient

from app.api.dependencies import get_storage_service
from app.main import app
from app.services.documents.storage import ObjectStorageInterface


class StubHealthyStorage(ObjectStorageInterface):
    def ensure_bucket(self) -> None:
        return None

    def upload_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        return object_key

    def download_bytes(self, object_key: str) -> bytes:
        return b""

    def delete_object(self, object_key: str) -> None:
        return None

    def check_health(self) -> dict[str, str]:
        return {"status": "healthy", "bucket": "test-bucket"}


def test_health_endpoint_returns_structured_envelope() -> None:
    app.dependency_overrides[get_storage_service] = lambda: StubHealthyStorage()
    try:
        client = TestClient(app)
        response = client.get("/api/v1/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert "X-Request-ID" in response.headers
    body = response.json()
    assert body["success"] is True
    assert body["data"]["service"] == "Enterprise AI Knowledge Platform"
    assert set(body["data"]["dependencies"].keys()) == {"database", "redis", "minio"}
