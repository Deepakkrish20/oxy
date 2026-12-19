"""Optional Anthropic-compatible REST adapter (registered only when key is provided)."""

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.http_base import HttpLLMProviderBase


class AnthropicCompatibleLLMProvider(HttpLLMProviderBase):
    """Adapter targeting Anthropic /v1/messages compatible HTTP APIs."""

    provider_name = "anthropic_compatible"

    def __init__(
        self,
        api_key: str,
        base_url: str = "https://api.anthropic.com",
        default_model: str = "claude-3-5-sonnet-latest",
        timeout_seconds: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        super().__init__(
            base_url=base_url,
            default_model=default_model,
            timeout_seconds=timeout_seconds,
            transport=transport,
        )
        self._api_key = api_key

    def _headers(self) -> dict[str, str]:
        return {
            "x-api-key": self._api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        }

    @staticmethod
    def _build_payload(
        messages: list[ChatMessage],
        model: str,
        temperature: float,
        max_tokens: int | None,
        stream: bool,
    ) -> dict[str, Any]:
        system_messages = [m.content for m in messages if m.role == "system"]
        chat_messages = [
            {"role": m.role, "content": m.content} for m in messages if m.role != "system"
        ]
        payload: dict[str, Any] = {
            "model": model,
            "messages": chat_messages,
            "max_tokens": max_tokens or 1024,
            "temperature": temperature,
            "stream": stream,
        }
        if system_messages:
            payload["system"] = "\n\n".join(system_messages)
        return payload

    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        target_model = model or self.default_model
        payload = self._build_payload(messages, target_model, temperature, max_tokens, stream=False)
        data = await self._post_json("/v1/messages", payload, headers=self._headers())
        blocks = data.get("content") or []
        text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
        usage = data.get("usage", {})
        return LLMResponse(
            content=text,
            model=data.get("model", target_model),
            provider=self.provider_name,
            usage={
                "prompt_tokens": int(usage.get("input_tokens", 0)),
                "completion_tokens": int(usage.get("output_tokens", 0)),
            },
            raw_metadata={"stop_reason": data.get("stop_reason")},
        )

    async def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        target_model = model or self.default_model
        payload = self._build_payload(messages, target_model, temperature, max_tokens, stream=True)
        async for line in self._stream_lines("/v1/messages", payload, headers=self._headers()):
            if not line.startswith("data:"):
                continue
            raw_json = line.removeprefix("data:").strip()
            if not raw_json or raw_json == "[DONE]":
                continue
            event = json.loads(raw_json)
            if event.get("type") == "content_block_delta":
                delta = event.get("delta", {}).get("text", "")
                if delta:
                    yield delta

    async def list_models(self) -> list[str]:
        return [
            m
            for m in dict.fromkeys(
                [
                    self.default_model,
                    "claude-3-5-sonnet-latest",
                    "claude-3-5-haiku-latest",
                    "claude-3-opus-latest",
                ]
            )
            if m
        ]

    async def check_health(self) -> dict[str, Any]:
        return {
            "status": "configured" if bool(self._api_key) else "unconfigured",
            "provider": self.provider_name,
        }
