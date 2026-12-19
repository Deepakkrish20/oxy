"""Shared HTTP transport and timeout helpers for REST-based LLM adapters."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import httpx

from app.services.llm.base import LLMProviderInterface
from app.services.llm.errors import map_httpx_error


class HttpLLMProviderBase(LLMProviderInterface):
    """Base helper providing consistent timeouts, injectable transport, and error mapping."""

    def __init__(
        self,
        base_url: str,
        default_model: str,
        timeout_seconds: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self.default_model = default_model
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    @asynccontextmanager
    async def _client(
        self, timeout_override: float | None = None
    ) -> AsyncIterator[httpx.AsyncClient]:
        effective_timeout = timeout_override or self._timeout_seconds
        timeout = httpx.Timeout(timeout=effective_timeout, connect=min(5.0, effective_timeout))
        async with httpx.AsyncClient(timeout=timeout, transport=self._transport) as client:
            yield client

    async def _get_json(
        self,
        path: str,
        headers: dict[str, str] | None = None,
        timeout_override: float = 5.0,
    ) -> dict[str, Any]:
        try:
            async with self._client(timeout_override=timeout_override) as client:
                response = await client.get(f"{self._base_url}{path}", headers=headers)
                response.raise_for_status()
                return response.json()
        except httpx.HTTPError as exc:
            raise map_httpx_error(self.provider_name, exc, timeout_override) from exc

    async def _post_json(
        self,
        path: str,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        try:
            async with self._client() as client:
                response = await client.post(
                    f"{self._base_url}{path}",
                    json=payload,
                    headers=headers,
                )
                response.raise_for_status()
                return response.json()
        except httpx.HTTPError as exc:
            raise map_httpx_error(self.provider_name, exc, self._timeout_seconds) from exc

    async def _stream_lines(
        self,
        path: str,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> AsyncIterator[str]:
        try:
            async with self._client() as client:
                async with client.stream(
                    "POST",
                    f"{self._base_url}{path}",
                    json=payload,
                    headers=headers,
                ) as response:
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if line:
                            yield line
        except httpx.HTTPError as exc:
            raise map_httpx_error(self.provider_name, exc, self._timeout_seconds) from exc
