"""Shared factory building interchangeable LLMProviderInterface adapters."""

import httpx

from app.services.llm.anthropic_provider import AnthropicCompatibleLLMProvider
from app.services.llm.base import LLMProviderInterface
from app.services.llm.gemini_provider import GeminiLLMProvider
from app.services.llm.ollama_provider import OllamaLLMProvider
from app.services.llm.openai_provider import OpenAICompatibleLLMProvider

DEFAULT_PROVIDER_URLS: dict[str, str] = {
    "ollama": "http://localhost:11434",
    "gemini": "https://generativelanguage.googleapis.com/v1beta",
    "openai_compatible": "https://api.openai.com/v1",
    "anthropic_compatible": "https://api.anthropic.com",
    "litellm_proxy": "http://localhost:4000/v1",
    "lm_studio": "http://localhost:1234/v1",
    "groq": "https://api.groq.com/openai/v1",
    "openrouter": "https://openrouter.ai/api/v1",
    "huggingface": "https://router.huggingface.co/v1",
}

DEFAULT_PROVIDER_MODELS: dict[str, str] = {
    "ollama": "llama3.2",
    "gemini": "gemini-2.0-flash",
    "openai_compatible": "gpt-4o-mini",
    "anthropic_compatible": "claude-3-5-sonnet-latest",
    "litellm_proxy": "gpt-4o-mini",
    "lm_studio": "local-model",
    "groq": "llama-3.1-8b-instant",
    "openrouter": "meta-llama/llama-3.1-8b-instruct:free",
    "huggingface": "Qwen/Qwen2.5-7B-Instruct",
}


def build_llm_provider_adapter(
    provider_type: str,
    *,
    base_url: str | None = None,
    api_key: str = "",
    default_model: str | None = None,
    timeout_seconds: float = 60.0,
    transport: httpx.AsyncBaseTransport | None = None,
    registry_key: str | None = None,
) -> LLMProviderInterface:
    """Instantiate the appropriate adapter for any supported provider_type."""
    resolved_url = (base_url or DEFAULT_PROVIDER_URLS.get(provider_type, "")).strip()
    resolved_model = (default_model or DEFAULT_PROVIDER_MODELS.get(provider_type, "")).strip()

    if provider_type == "ollama":
        provider = OllamaLLMProvider(
            base_url=resolved_url or DEFAULT_PROVIDER_URLS["ollama"],
            default_model=resolved_model or DEFAULT_PROVIDER_MODELS["ollama"],
            timeout_seconds=timeout_seconds,
            transport=transport,
        )
        if registry_key:
            provider.provider_name = registry_key
        return provider

    if provider_type == "gemini":
        provider = GeminiLLMProvider(
            api_key=api_key,
            base_url=resolved_url or DEFAULT_PROVIDER_URLS["gemini"],
            default_model=resolved_model or DEFAULT_PROVIDER_MODELS["gemini"],
            timeout_seconds=timeout_seconds,
            transport=transport,
        )
        if registry_key:
            provider.provider_name = registry_key
        return provider

    if provider_type == "anthropic_compatible":
        provider = AnthropicCompatibleLLMProvider(
            api_key=api_key,
            base_url=resolved_url or DEFAULT_PROVIDER_URLS["anthropic_compatible"],
            default_model=resolved_model or DEFAULT_PROVIDER_MODELS["anthropic_compatible"],
            timeout_seconds=timeout_seconds,
            transport=transport,
        )
        if registry_key:
            provider.provider_name = registry_key
        return provider

    # OpenAI wire-compatible providers: openai_compatible, groq, openrouter, huggingface
    return OpenAICompatibleLLMProvider(
        api_key=api_key,
        base_url=resolved_url or DEFAULT_PROVIDER_URLS.get(provider_type, "https://api.openai.com/v1"),
        default_model=resolved_model or DEFAULT_PROVIDER_MODELS.get(provider_type, "gpt-4o-mini"),
        timeout_seconds=timeout_seconds,
        transport=transport,
        provider_name_override=registry_key or provider_type,
    )
