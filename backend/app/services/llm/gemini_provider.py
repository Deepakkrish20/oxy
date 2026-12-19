"""Optional Google Gemini REST adapter (registered only when GEMINI_API_KEY is supplied)."""

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.services.llm.base import ChatMessage, LLMResponse
from app.services.llm.http_base import HttpLLMProviderBase


class GeminiLLMProvider(HttpLLMProviderBase):
    """Adapter for Gemini generateContent and streamGenerateContent REST endpoints."""

    provider_name = "gemini"

    def __init__(
        self,
        api_key: str,
        base_url: str = "https://generativelanguage.googleapis.com/v1beta",
        default_model: str = "gemini-2.0-flash",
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
        return {"x-goog-api-key": self._api_key, "Content-Type": "application/json"}

    @staticmethod
    def _build_payload(
        messages: list[ChatMessage],
        temperature: float,
        max_tokens: int | None,
    ) -> dict[str, Any]:
        system_parts = [{"text": m.content} for m in messages if m.role == "system"]
        contents = [
            {
                "role": "model" if m.role == "assistant" else "user",
                "parts": [{"text": m.content}],
            }
            for m in messages
            if m.role != "system"
        ]
        gen_config: dict[str, Any] = {"temperature": temperature}
        if max_tokens is not None:
            gen_config["maxOutputTokens"] = max_tokens

        payload: dict[str, Any] = {"contents": contents, "generationConfig": gen_config}
        if system_parts:
            payload["systemInstruction"] = {"parts": system_parts}
        return payload

    @staticmethod
    def _extract_text(data: dict[str, Any]) -> str:
        candidates = data.get("candidates") or []
        if not candidates:
            return ""
        parts = candidates[0].get("content", {}).get("parts") or []
        return "".join(part.get("text", "") for part in parts)

    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        target_model = model or self.default_model
        payload = self._build_payload(messages, temperature, max_tokens)
        data = await self._post_json(
            f"/models/{target_model}:generateContent",
            payload,
            headers=self._headers(),
        )
        usage_meta = data.get("usageMetadata", {})
        return LLMResponse(
            content=self._extract_text(data),
            model=target_model,
            provider=self.provider_name,
            usage={
                "prompt_tokens": int(usage_meta.get("promptTokenCount", 0)),
                "completion_tokens": int(usage_meta.get("candidatesTokenCount", 0)),
            },
            raw_metadata={"finish_reason": (data.get("candidates") or [{}])[0].get("finishReason")},
        )

    async def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        target_model = model or self.default_model
        payload = self._build_payload(messages, temperature, max_tokens)
        path = f"/models/{target_model}:streamGenerateContent?alt=sse"
        async for line in self._stream_lines(path, payload, headers=self._headers()):
            if not line.startswith("data:"):
                continue
            raw_json = line.removeprefix("data:").strip()
            if not raw_json or raw_json == "[DONE]":
                continue
            text = self._extract_text(json.loads(raw_json))
            if text:
                yield text

    async def list_models(self) -> list[str]:
        defaults = [
            m
            for m in dict.fromkeys(
                [self.default_model, "gemini-2.0-flash", "gemini-1.5-flash", "gemini-1.5-pro"]
            )
            if m
        ]
        if not self._api_key:
            return defaults
        try:
            data = await self._get_json(
                "/models",
                headers={"x-goog-api-key": self._api_key},
                timeout_override=5.0,
            )
            raw_discovered = [
                m.get("name", "").removeprefix("models/")
                for m in data.get("models", [])
                if "generateContent" in (m.get("supportedGenerationMethods") or [])
            ]
            chat_only = [
                m
                for m in raw_discovered
                if m and not any(tag in m.lower() for tag in ("tts", "image", "banana"))
            ]
            discovered = chat_only or [m for m in raw_discovered if m]
            if not discovered:
                return defaults
            merged = list(dict.fromkeys([self.default_model, *discovered]))
            return [m for m in merged if m][:25]
        except Exception:
            return defaults

    async def check_health(self) -> dict[str, Any]:
        return {
            "status": "configured" if bool(self._api_key) else "unconfigured",
            "provider": self.provider_name,
        }
