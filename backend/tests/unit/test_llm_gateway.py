"""Mock-based unit tests for the provider-independent LLM gateway and adapters."""

import json

import httpx
import pytest

from app.core.config import Settings
from app.main import create_application
from app.services.llm import (
    AnthropicCompatibleLLMProvider,
    ChatMessage,
    GeminiLLMProvider,
    LLMAuthenticationError,
    LLMGateway,
    LLMNotConfiguredError,
    LLMProviderError,
    LLMProviderRegistry,
    LLMRateLimitError,
    LLMTimeoutError,
    OllamaLLMProvider,
    OpenAICompatibleLLMProvider,
)


def _base_settings(**overrides) -> Settings:
    params = {
        "SECRET_KEY": "test-secret-key-at-least-32-chars-long",
        "DATABASE_URL": "sqlite+pysqlite:///:memory:",
        "MINIO_ACCESS_KEY": "k",
        "MINIO_SECRET_KEY": "s",
        "OPTIONAL_AI_PROVIDER": "none",
        "GEMINI_API_KEY": "",
        "OPENAI_COMPATIBLE_API_KEY": "",
        "OPENAI_COMPATIBLE_BASE_URL": "",
        "ANTHROPIC_COMPATIBLE_API_KEY": "",
    }
    params.update(overrides)
    return Settings(**params)


def test_app_and_gateway_start_without_ai_credentials() -> None:
    app = create_application()
    assert app.title == "Enterprise AI Knowledge Platform"

    gateway = LLMGateway(settings=_base_settings())
    assert gateway.list_available_providers() == []
    with pytest.raises(LLMNotConfiguredError):
        gateway.get_provider()


async def test_ollama_adapter_completion_stream_and_health() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/tags":
            return httpx.Response(200, json={"models": [{"name": "llama3.2"}]})
        payload = json.loads(request.content.decode())
        if payload.get("stream"):
            ndjson = (
                json.dumps({"message": {"content": "Hello "}})
                + "\n"
                + json.dumps({"message": {"content": "world"}})
                + "\n"
            )
            return httpx.Response(200, content=ndjson.encode())
        return httpx.Response(
            200,
            json={
                "message": {"content": "Ollama reply"},
                "prompt_eval_count": 12,
                "eval_count": 4,
                "done_reason": "stop",
            },
        )

    provider = OllamaLLMProvider(transport=httpx.MockTransport(handler))
    health = await provider.check_health()
    assert health == {"status": "healthy", "provider": "ollama", "models_available": 1}

    result = await provider.generate_chat_completion([ChatMessage(role="user", content="Hi")])
    assert result.content == "Ollama reply"
    assert result.provider == "ollama"
    assert result.usage == {"prompt_tokens": 12, "completion_tokens": 4}

    tokens = [
        token
        async for token in provider.stream_chat_completion([ChatMessage(role="user", content="Hi")])
    ]
    assert tokens == ["Hello ", "world"]


async def test_gemini_adapter_completion_stream_and_auth_error() -> None:
    secret_key = "fake-gemini-key-never-leak"

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["x-goog-api-key"] == secret_key
        if "bad-model" in request.url.path:
            return httpx.Response(401, json={"error": {"message": "invalid key"}})
        if "streamGenerateContent" in request.url.path:
            sse = (
                'data: {"candidates":[{"content":{"parts":[{"text":"Gem "}]}}]}\n\n'
                'data: {"candidates":[{"content":{"parts":[{"text":"AI"}]}}]}\n\n'
            )
            return httpx.Response(200, content=sse.encode())
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {"content": {"parts": [{"text": "Gemini reply"}]}, "finishReason": "STOP"}
                ],
                "usageMetadata": {"promptTokenCount": 8, "candidatesTokenCount": 3},
            },
        )

    provider = GeminiLLMProvider(api_key=secret_key, transport=httpx.MockTransport(handler))
    result = await provider.generate_chat_completion(
        [ChatMessage(role="system", content="Be concise"), ChatMessage(role="user", content="Hi")]
    )
    assert result.content == "Gemini reply"
    assert result.provider == "gemini"
    assert result.usage == {"prompt_tokens": 8, "completion_tokens": 3}

    streamed = [
        t async for t in provider.stream_chat_completion([ChatMessage(role="user", content="Hi")])
    ]
    assert streamed == ["Gem ", "AI"]

    with pytest.raises(LLMAuthenticationError) as exc_info:
        await provider.generate_chat_completion(
            [ChatMessage(role="user", content="Hi")], model="bad-model"
        )
    assert secret_key not in str(exc_info.value.message)


async def test_openai_compatible_adapter_completion_stream_and_rate_limit() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        if payload.get("model") == "rate-limited":
            return httpx.Response(429, json={"error": "too many requests"})
        if payload.get("stream"):
            sse = (
                'data: {"choices":[{"delta":{"content":"Open"}}]}\n\n'
                'data: {"choices":[{"delta":{"content":"AI"}}]}\n\n'
                "data: [DONE]\n\n"
            )
            return httpx.Response(200, content=sse.encode())
        return httpx.Response(
            200,
            json={
                "model": "gpt-4o-mini",
                "choices": [{"message": {"content": "OpenAI reply"}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 10, "completion_tokens": 5},
            },
        )

    provider = OpenAICompatibleLLMProvider(
        api_key="fake-openai-key",
        transport=httpx.MockTransport(handler),
    )
    res = await provider.generate_chat_completion([ChatMessage(role="user", content="Hi")])
    assert res.content == "OpenAI reply"
    assert res.usage == {"prompt_tokens": 10, "completion_tokens": 5}

    tokens = [
        t async for t in provider.stream_chat_completion([ChatMessage(role="user", content="Hi")])
    ]
    assert tokens == ["Open", "AI"]

    with pytest.raises(LLMRateLimitError):
        await provider.generate_chat_completion(
            [ChatMessage(role="user", content="Hi")], model="rate-limited"
        )


async def test_anthropic_adapter_completion_stream_and_timeout() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        if payload.get("model") == "timeout-model":
            raise httpx.ReadTimeout("timed out", request=request)
        if payload.get("model") == "error-model":
            return httpx.Response(500, json={"error": "upstream failure"})
        if payload.get("stream"):
            sse = (
                'data: {"type":"content_block_delta","delta":{"text":"Claude "}}\n\n'
                'data: {"type":"content_block_delta","delta":{"text":"stream"}}\n\n'
            )
            return httpx.Response(200, content=sse.encode())
        return httpx.Response(
            200,
            json={
                "model": "claude-3-5-sonnet-latest",
                "content": [{"type": "text", "text": "Anthropic reply"}],
                "usage": {"input_tokens": 9, "output_tokens": 6},
                "stop_reason": "end_turn",
            },
        )

    provider = AnthropicCompatibleLLMProvider(
        api_key="fake-anthropic-key",
        timeout_seconds=5.0,
        transport=httpx.MockTransport(handler),
    )
    res = await provider.generate_chat_completion([ChatMessage(role="user", content="Hi")])
    assert res.content == "Anthropic reply"
    assert res.usage == {"prompt_tokens": 9, "completion_tokens": 6}

    tokens = [
        t async for t in provider.stream_chat_completion([ChatMessage(role="user", content="Hi")])
    ]
    assert tokens == ["Claude ", "stream"]

    with pytest.raises(LLMTimeoutError):
        await provider.generate_chat_completion(
            [ChatMessage(role="user", content="Hi")], model="timeout-model"
        )

    with pytest.raises(LLMProviderError):
        await provider.generate_chat_completion(
            [ChatMessage(role="user", content="Hi")], model="error-model"
        )


async def test_gateway_registry_routes_and_streams_without_vendor_coupling() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content.decode())
        if payload.get("stream"):
            return httpx.Response(
                200,
                content=(json.dumps({"message": {"content": "chunk-1"}}) + "\n").encode(),
            )
        return httpx.Response(200, json={"message": {"content": "routed-response"}})

    registry = LLMProviderRegistry()
    gateway = LLMGateway(settings=_base_settings(), registry=registry)
    gateway.register_provider(OllamaLLMProvider(transport=httpx.MockTransport(handler)))

    assert gateway.list_available_providers() == ["ollama"]
    response = await gateway.complete(
        [ChatMessage(role="user", content="Ping")], provider_name="ollama"
    )
    assert response.content == "routed-response"

    streamed = [
        t
        async for t in gateway.stream(
            [ChatMessage(role="user", content="Ping")], provider_name="ollama"
        )
    ]
    assert streamed == ["chunk-1"]
