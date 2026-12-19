"""Optional OpenAI-compatible REST adapter (OpenAI, vLLM, Groq, LM Studio, etc.)."""

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.http_base import HttpLLMProviderBase


class OpenAICompatibleLLMProvider(HttpLLMProviderBase):
    """Adapter targeting /chat/completions compatible HTTP APIs."""

    provider_name = "openai_compatible"

    def __init__(
        self,
        api_key: str,
        base_url: str = "https://api.openai.com/v1",
        default_model: str = "gpt-4o-mini",
        timeout_seconds: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
        provider_name_override: str | None = None,
    ) -> None:
        super().__init__(
            base_url=base_url,
            default_model=default_model,
            timeout_seconds=timeout_seconds,
            transport=transport,
        )
        self._api_key = api_key
        if provider_name_override:
            self.provider_name = provider_name_override

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        return headers

    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        target_model = model or self.default_model
        payload: dict[str, Any] = {
            "model": target_model,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
            "temperature": temperature,
            "stream": False,
        }
        if max_tokens is not None:
            payload["max_tokens"] = max_tokens

        data = await self._post_json("/chat/completions", payload, headers=self._headers())
        choices = data.get("choices") or [{}]
        content = choices[0].get("message", {}).get("content", "")
        usage = data.get("usage", {})
        return LLMResponse(
            content=content,
            model=data.get("model", target_model),
            provider=self.provider_name,
            usage={
                "prompt_tokens": int(usage.get("prompt_tokens", 0)),
                "completion_tokens": int(usage.get("completion_tokens", 0)),
            },
            raw_metadata={"finish_reason": choices[0].get("finish_reason")},
        )

    async def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        target_model = model or self.default_model
        payload: dict[str, Any] = {
            "model": target_model,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
            "temperature": temperature,
            "stream": True,
        }
        if max_tokens is not None:
            payload["max_tokens"] = max_tokens

        async for line in self._stream_lines("/chat/completions", payload, headers=self._headers()):
            if not line.startswith("data:"):
                continue
            raw_json = line.removeprefix("data:").strip()
            if not raw_json or raw_json == "[DONE]":
                continue
            chunk = json.loads(raw_json)
            delta = (chunk.get("choices") or [{}])[0].get("delta", {}).get("content", "")
            if delta:
                yield delta

    async def list_models(self) -> list[str]:
        if not (self._api_key or self._base_url):
            return [self.default_model] if self.default_model else []
        try:
            data = await self._get_json("/models", headers=self._headers(), timeout_override=5.0)
            discovered = [item.get("id") for item in data.get("data", []) if item.get("id")]
            if self.default_model and self.default_model not in discovered:
                return [self.default_model, *discovered[:25]]
            return discovered[:25] or ([self.default_model] if self.default_model else [])
        except Exception:
            return [self.default_model] if self.default_model else []

    async def check_health(self) -> dict[str, Any]:
        return {
            "status": "configured" if bool(self._api_key or self._base_url) else "unconfigured",
            "provider": self.provider_name,
        }
