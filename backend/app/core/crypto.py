"""Symmetric encryption helpers for protecting stored connector credentials at rest."""

import base64
import hashlib
import json
from typing import Any

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings
from app.core.exceptions import AppException


def _derive_fernet_key(secret_key: str) -> bytes:
    digest = hashlib.sha256(secret_key.encode("utf-8")).digest()
    return base64.urlsafe_b64encode(digest)


def encrypt_credentials(
    credentials: dict[str, Any] | None, secret_key: str | None = None
) -> str | None:
    """Encrypt a credentials dictionary into a Fernet token string for DB persistence."""
    if not credentials:
        return None
    effective_secret = secret_key or get_settings().SECRET_KEY
    fernet = Fernet(_derive_fernet_key(effective_secret))
    serialized = json.dumps(credentials, separators=(",", ":")).encode("utf-8")
    return fernet.encrypt(serialized).decode("ascii")


def decrypt_credentials(token: str | None, secret_key: str | None = None) -> dict[str, Any]:
    """Decrypt a stored Fernet credentials blob back into a dictionary."""
    if not token:
        return {}
    effective_secret = secret_key or get_settings().SECRET_KEY
    fernet = Fernet(_derive_fernet_key(effective_secret))
    try:
        plaintext = fernet.decrypt(token.encode("ascii"))
        loaded = json.loads(plaintext.decode("utf-8"))
        return loaded if isinstance(loaded, dict) else {}
    except (InvalidToken, json.JSONDecodeError) as exc:
        raise AppException(
            message="Stored connector credentials could not be decrypted.",
            code="CREDENTIAL_DECRYPTION_ERROR",
            status_code=500,
        ) from exc
