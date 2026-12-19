"""Optional local Ollama LLM adapter using HTTPX (no paid credentials required)."""

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.http_base import HttpLLMProviderBase


class OllamaLLMProvider(HttpLLMProviderBase):
    """Adapter communicating with a local Ollama runtime over HTTP."""

    provider_name = "ollama"

    def __init__(
        self,
        base_url: str = "http://localhost:11434",
        default_model: str = "llama3.2",
        timeout_seconds: float = 60.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        super().__init__(
            base_url=base_url,
            default_model=default_model,
            timeout_seconds=timeout_seconds,
            transport=transport,
        )

    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        target_model = model or self.default_model
        options: dict[str, Any] = {"temperature": temperature}
        if max_tokens is not None:
            options["num_predict"] = max_tokens

        payload = {
            "model": target_model,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
            "stream": False,
            "options": options,
        }
        data = await self._post_json("/api/chat", payload)

        return LLMResponse(
            content=data.get("message", {}).get("content", ""),
            model=target_model,
            provider=self.provider_name,
            usage={
                "prompt_tokens": int(data.get("prompt_eval_count", 0)),
                "completion_tokens": int(data.get("eval_count", 0)),
            },
            raw_metadata={"done_reason": data.get("done_reason")},
        )

    async def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        target_model = model or self.default_model
        options: dict[str, Any] = {"temperature": temperature}
        if max_tokens is not None:
            options["num_predict"] = max_tokens

        payload = {
            "model": target_model,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
            "stream": True,
            "options": options,
        }
        async for line in self._stream_lines("/api/chat", payload):
            chunk = json.loads(line)
            token = chunk.get("message", {}).get("content", "")
            if token:
                yield token

    async def list_models(self) -> list[str]:
        try:
            data = await self._get_json("/api/tags", timeout_override=3.0)
            all_models = [m.get("name") for m in data.get("models", []) if m.get("name")]
            chat_models = [m for m in all_models if "embed" not in m.lower()]
            discovered = chat_models or all_models
            if self.default_model and self.default_model not in discovered:
                return [self.default_model, *discovered]
            return discovered or ([self.default_model] if self.default_model else [])
        except Exception:
            return [self.default_model] if self.default_model else []

    async def check_health(self) -> dict[str, Any]:
        try:
            async with self._client(timeout_override=3.0) as client:
                response = await client.get(f"{self._base_url}/api/tags")
                response.raise_for_status()
                models = [m.get("name") for m in response.json().get("models", []) if m.get("name")]
                return {
                    "status": "healthy",
                    "provider": self.provider_name,
                    "models_available": len(models),
                }
        except httpx.HTTPError as exc:
            return {
                "status": "unhealthy",
                "provider": self.provider_name,
                "error": type(exc).__name__,
            }
