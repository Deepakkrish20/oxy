"""Unit tests for multi-provider LLM fallback, factory adapters, and model discovery."""

import json

import httpx
import pytest

from app.core.config import Settings
from app.services.llm import (
    ChatMessage,
    GeminiLLMProvider,
    LLMGateway,
    LLMTimeoutError,
    OllamaLLMProvider,
    OpenAICompatibleLLMProvider,
    build_llm_provider_adapter,
)


def _settings() -> Settings:
    return Settings(
        SECRET_KEY="test-secret-key-at-least-32-chars-long",
        DATABASE_URL="sqlite+pysqlite:///:memory:",
        MINIO_ACCESS_KEY="k",
        MINIO_SECRET_KEY="s",
        OPTIONAL_AI_PROVIDER="none",
    )


async def test_gateway_complete_and_stream_fallback_on_transient_failure() -> None:
    def failing_ollama(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout", request=request)

    def healthy_openai(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        if payload.get("stream"):
            sse = (
                'data: {"choices":[{"delta":{"content":"Backup "}}]}\n\n'
                'data: {"choices":[{"delta":{"content":"works"}}]}\n\n'
                "data: [DONE]\n\n"
            )
            return httpx.Response(200, content=sse.encode())
        return httpx.Response(
            200,
            json={
                "model": "gpt-4o-mini",
                "choices": [{"message": {"content": "Backup response"}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 8, "completion_tokens": 4},
            },
        )

    gateway = LLMGateway(
        settings=_settings(),
        default_provider_name="ollama",
        fallback_order=["ollama", "openai_compatible"],
    )
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(failing_ollama)))
    gateway.register_provider(
        OpenAICompatibleLLMProvider(
            api_key="sk-test",
            transport=httpx.MockTransport(healthy_openai),
        )
    )

    resp = await gateway.complete([ChatMessage(role="user", content="Hi")])
    assert resp.provider == "openai_compatible"
    assert resp.content == "Backup response"
    assert resp.raw_metadata["fallback_used"] is True
    assert resp.raw_metadata["attempted_providers"] == ["ollama", "openai_compatible"]

    tokens = [t async for t in gateway.stream([ChatMessage(role="user", content="Hi")])]
    assert tokens == ["Backup ", "works"]


async def test_explicit_provider_failure_raises_without_silent_switch() -> None:
    def failing_ollama(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout", request=request)

    gateway = LLMGateway(settings=_settings(), fallback_order=["ollama", "openai_compatible"])
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(failing_ollama)))
    gateway.register_provider(
        OpenAICompatibleLLMProvider(
            api_key="sk-test",
            transport=httpx.MockTransport(lambda req: httpx.Response(200, json={})),
        )
    )

    with pytest.raises(LLMTimeoutError):
        await gateway.complete(
            [ChatMessage(role="user", content="Hi")],
            provider_name="ollama",
        )


async def test_provider_model_discovery_and_factory_variants() -> None:
    def ollama_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/tags":
            return httpx.Response(
                200,
                json={"models": [{"name": "llama3.2:1b"}, {"name": "qwen2.5:3b"}]},
            )
        return httpx.Response(404)

    def openai_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/models"):
            return httpx.Response(
                200,
                json={"data": [{"id": "llama-3.1-8b-instant"}, {"id": "mixtral-8x7b-32768"}]},
            )
        return httpx.Response(404)

    def gemini_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "models": [
                    {
                        "name": "models/gemini-2.0-flash",
                        "supportedGenerationMethods": ["generateContent"],
                    },
                    {
                        "name": "models/embedding-001",
                        "supportedGenerationMethods": ["embedContent"],
                    },
                ]
            },
        )

    ollama = OllamaLLMProvider(
        default_model="llama3.2:1b",
        transport=httpx.MockTransport(ollama_handler),
    )
    groq = build_llm_provider_adapter(
        "groq",
        api_key="gsk-test",
        default_model="llama-3.1-8b-instant",
        transport=httpx.MockTransport(openai_handler),
    )
    gemini = GeminiLLMProvider(api_key="gm-key", transport=httpx.MockTransport(gemini_handler))

    assert await ollama.list_models() == ["llama3.2:1b", "qwen2.5:3b"]
    assert groq.provider_name == "groq"
    assert await groq.list_models() == ["llama-3.1-8b-instant", "mixtral-8x7b-32768"]
    discovered_gemini = await gemini.list_models()
    assert "gemini-2.0-flash" in discovered_gemini
    assert "embedding-001" not in discovered_gemini
