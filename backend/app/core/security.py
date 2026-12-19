"""Cryptographic utilities for password hashing, JWT tokens, API keys, and encrypted secrets."""

import base64
import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from cryptography.fernet import Fernet, InvalidToken
from pwdlib import PasswordHash

from app.core.config import get_settings
from app.core.exceptions import UnauthorizedException

password_hasher = PasswordHash.recommended()

PAT_PREFIX = "cube_pat_"
SERVICE_KEY_PREFIX = "cube_sk_"


def _get_fernet() -> Fernet:
    """Derive a deterministic Fernet cipher from the application SECRET_KEY."""
    secret = get_settings().SECRET_KEY.encode("utf-8")
    derived_key = base64.urlsafe_b64encode(hashlib.sha256(secret).digest())
    return Fernet(derived_key)


def encrypt_secret(plain_secret: str) -> str:
    """Encrypt a sensitive credential before storing in the database."""
    return _get_fernet().encrypt(plain_secret.encode("utf-8")).decode("utf-8")


def decrypt_secret(encrypted_secret: str | None) -> str:
    """Decrypt a stored credential, returning empty string if unset or invalid."""
    if not encrypted_secret:
        return ""
    try:
        return _get_fernet().decrypt(encrypted_secret.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return ""


def mask_secret(plain_secret: str | None) -> str | None:
    """Return a masked preview of a secret without exposing sensitive characters."""
    if not plain_secret:
        return None
    if len(plain_secret) <= 8:
        return "*" * len(plain_secret)
    return f"{plain_secret[:3]}...{plain_secret[-4:]}"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against its stored hash."""
    if not hashed_password or not hashed_password.startswith("$"):
        return False
    return password_hasher.verify(plain_password, hashed_password)


def hash_bearer_secret(token: str) -> str:
    """Compute SHA-256 hex digest for a Personal Access Token or Service API key."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_pat_token() -> tuple[str, str, str]:
    """Generate a Personal Access Token returning (raw_token, sha256_hash, display_mask)."""
    raw_secret = secrets.token_urlsafe(32)
    raw_token = f"{PAT_PREFIX}{raw_secret}"
    display = f"{PAT_PREFIX}{raw_secret[:4]}****{raw_secret[-4:]}"
    return raw_token, hash_bearer_secret(raw_token), display


def generate_service_api_key() -> tuple[str, str, str]:
    """Generate an organization Service Account API Key (raw_key, sha256_hash, display)."""
    raw_secret = secrets.token_urlsafe(32)
    raw_key = f"{SERVICE_KEY_PREFIX}{raw_secret}"
    display = f"{SERVICE_KEY_PREFIX}{raw_secret[:4]}****{raw_secret[-4:]}"
    return raw_key, hash_bearer_secret(raw_key), display


def create_access_token(subject: str, claims: dict[str, Any] | None = None) -> str:
    """Create a signed JWT access token."""
    settings = get_settings()
    now = datetime.now(UTC)
    expire = now + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    payload: dict[str, Any] = {
        "sub": subject,
        "iat": now,
        "exp": expire,
        "type": "access",
    }
    if claims:
        payload.update(claims)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(subject: str, claims: dict[str, Any] | None = None) -> str:
    """Create a signed JWT refresh token."""
    settings = get_settings()
    now = datetime.now(UTC)
    expire = now + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS)
    payload: dict[str, Any] = {
        "sub": subject,
        "iat": now,
        "exp": expire,
        "type": "refresh",
    }
    if claims:
        payload.update(claims)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT token, raising UnauthorizedException on failure."""
    settings = get_settings()
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.InvalidTokenError as exc:
        raise UnauthorizedException("Invalid or expired authentication token.") from exc
