"""Normalized LLM exception hierarchy and HTTP error mapping utilities."""

import httpx
from fastapi import status

from app.core.exceptions import AppException, ExternalServiceException


class LLMProviderError(ExternalServiceException):
    """Base error raised when an LLM provider request fails."""

    def __init__(
        self,
        provider: str,
        message: str,
        code: str = "LLM_PROVIDER_ERROR",
        status_code: int = status.HTTP_502_BAD_GATEWAY,
        details: str | None = None,
    ) -> None:
        self.provider = provider
        super(ExternalServiceException, self).__init__(
            message=message,
            code=code,
            status_code=status_code,
            details=details,
        )


class LLMTimeoutError(LLMProviderError):
    """Raised when an LLM provider exceeds the configured request timeout."""

    def __init__(self, provider: str, timeout_seconds: float) -> None:
        super().__init__(
            provider=provider,
            message=f"LLM provider '{provider}' timed out after {timeout_seconds}s.",
            code="LLM_TIMEOUT",
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
        )


class LLMRateLimitError(LLMProviderError):
    """Raised when an LLM provider rejects a request due to rate/quota limits."""

    def __init__(self, provider: str) -> None:
        super().__init__(
            provider=provider,
            message=f"LLM provider '{provider}' rate limit or quota exceeded.",
            code="LLM_RATE_LIMITED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        )


class LLMAuthenticationError(LLMProviderError):
    """Raised when provider credentials are invalid or rejected."""

    def __init__(self, provider: str) -> None:
        super().__init__(
            provider=provider,
            message=f"Authentication failed for LLM provider '{provider}'.",
            code="LLM_AUTH_ERROR",
            status_code=status.HTTP_502_BAD_GATEWAY,
        )


class LLMNotConfiguredError(AppException):
    """Raised when no active LLM provider is configured or registered."""

    def __init__(self, message: str, code: str = "LLM_PROVIDER_NOT_CONFIGURED") -> None:
        super().__init__(
            message=message,
            code=code,
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


def map_httpx_error(
    provider: str, exc: httpx.HTTPError, timeout_seconds: float
) -> LLMProviderError:
    """Convert raw HTTPX transport/status exceptions into sanitized LLMProviderError instances."""
    if isinstance(exc, httpx.TimeoutException):
        return LLMTimeoutError(provider=provider, timeout_seconds=timeout_seconds)

    if isinstance(exc, httpx.HTTPStatusError):
        status_code = exc.response.status_code
        if status_code in (401, 403):
            return LLMAuthenticationError(provider=provider)
        if status_code == 429:
            return LLMRateLimitError(provider=provider)
        return LLMProviderError(
            provider=provider,
            message=f"LLM provider '{provider}' returned HTTP {status_code}.",
            details=f"status_code={status_code}",
        )

    return LLMProviderError(
        provider=provider,
        message=f"Unable to reach LLM provider '{provider}'.",
        details=type(exc).__name__,
    )
