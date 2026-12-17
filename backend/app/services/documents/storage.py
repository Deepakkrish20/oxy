"""S3-compatible object storage interface and MinIO client implementation."""

from abc import ABC, abstractmethod
from io import BytesIO
from typing import Any

import urllib3
from minio import Minio
from minio.error import S3Error

from app.core.config import Settings, get_settings
from app.core.exceptions import ExternalServiceException


class ObjectStorageInterface(ABC):
    """Abstract storage contract so object storage can be swapped without touching callers."""

    @abstractmethod
    def ensure_bucket(self) -> None:
        """Ensure the configured bucket exists."""

    @abstractmethod
    def upload_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        """Upload raw bytes and return the stored object key."""

    @abstractmethod
    def download_bytes(self, object_key: str) -> bytes:
        """Download raw bytes for a given object key."""

    @abstractmethod
    def delete_object(self, object_key: str) -> None:
        """Delete an object by key."""

    @abstractmethod
    def check_health(self) -> dict[str, Any]:
        """Return connectivity status for health checks."""


class MinIOStorageService(ObjectStorageInterface):
    """MinIO implementation of ObjectStorageInterface."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()
        self._bucket = self._settings.MINIO_BUCKET
        self._client = Minio(
            endpoint=self._settings.MINIO_ENDPOINT,
            access_key=self._settings.MINIO_ACCESS_KEY,
            secret_key=self._settings.MINIO_SECRET_KEY,
            secure=self._settings.MINIO_USE_SSL,
        )

    def ensure_bucket(self) -> None:
        try:
            if not self._client.bucket_exists(self._bucket):
                self._client.make_bucket(self._bucket)
        except S3Error as exc:
            raise ExternalServiceException(
                "MinIO bucket verification failed.", details=str(exc)
            ) from exc

    def upload_bytes(self, object_key: str, data: bytes, content_type: str) -> str:
        self.ensure_bucket()
        try:
            self._client.put_object(
                bucket_name=self._bucket,
                object_name=object_key,
                data=BytesIO(data),
                length=len(data),
                content_type=content_type,
            )
            return object_key
        except S3Error as exc:
            raise ExternalServiceException(
                "Failed to upload object to MinIO.", details=str(exc)
            ) from exc

    def download_bytes(self, object_key: str) -> bytes:
        try:
            response = self._client.get_object(self._bucket, object_key)
            try:
                return response.read()
            finally:
                response.close()
                response.release_conn()
        except S3Error as exc:
            raise ExternalServiceException(
                "Failed to download object from MinIO.", details=str(exc)
            ) from exc

    def delete_object(self, object_key: str) -> None:
        try:
            self._client.remove_object(self._bucket, object_key)
        except S3Error as exc:
            raise ExternalServiceException(
                "Failed to delete object from MinIO.", details=str(exc)
            ) from exc

    def check_health(self) -> dict[str, Any]:
        try:
            health_client = Minio(
                endpoint=self._settings.MINIO_ENDPOINT,
                access_key=self._settings.MINIO_ACCESS_KEY,
                secret_key=self._settings.MINIO_SECRET_KEY,
                secure=self._settings.MINIO_USE_SSL,
                http_client=urllib3.PoolManager(
                    timeout=urllib3.Timeout(connect=1.5, read=2.0),
                    retries=False,
                ),
            )
            exists = health_client.bucket_exists(self._bucket)
            return {
                "status": "healthy",
                "bucket": self._bucket,
                "bucket_exists": exists,
            }
        except Exception as exc:
            return {
                "status": "unhealthy",
                "error": str(exc),
            }
