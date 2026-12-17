"""Provider-independent LLM gateway routing completions and streams via registry."""

from collections.abc import AsyncIterator
from typing import Any

from app.core.config import Settings, get_settings
from app.services.llm.anthropic_provider import AnthropicCompatibleLLMProvider
from app.services.llm.base import ChatMessage, LLMProviderInterface, LLMResponse
from app.services.llm.errors import LLMNotConfiguredError
from app.services.llm.gemini_provider import GeminiLLMProvider
from app.services.llm.ollama_provider import OllamaLLMProvider
from app.services.llm.openai_provider import OpenAICompatibleLLMProvider
from app.services.llm.registry import LLMProviderRegistry


class LLMGateway:
    """Facade managing provider registration, resolution, completion, and streaming."""

    def __init__(
        self,
        settings: Settings | None = None,
        registry: LLMProviderRegistry | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._registry = registry or LLMProviderRegistry()
        self._register_configured_providers()

    def _register_configured_providers(self) -> None:
        timeout = self._settings.LLM_TIMEOUT_SECONDS
        model_override = self._settings.OPTIONAL_MODEL_NAME or None

        if self._settings.OPTIONAL_AI_PROVIDER == "ollama":
            self.register_provider(
                OllamaLLMProvider(
                    base_url=self._settings.OLLAMA_BASE_URL,
                    default_model=model_override or "llama3.2",
                    timeout_seconds=timeout,
                )
            )

        if self._settings.GEMINI_API_KEY:
            self.register_provider(
                GeminiLLMProvider(
                    api_key=self._settings.GEMINI_API_KEY,
                    base_url=self._settings.GEMINI_BASE_URL,
                    default_model=model_override or "gemini-2.0-flash",
                    timeout_seconds=timeout,
                )
            )

        if self._settings.OPENAI_COMPATIBLE_API_KEY or self._settings.OPENAI_COMPATIBLE_BASE_URL:
            self.register_provider(
                OpenAICompatibleLLMProvider(
                    api_key=self._settings.OPENAI_COMPATIBLE_API_KEY,
                    base_url=self._settings.OPENAI_COMPATIBLE_BASE_URL
                    or "https://api.openai.com/v1",
                    default_model=model_override or "gpt-4o-mini",
                    timeout_seconds=timeout,
                )
            )

        if self._settings.ANTHROPIC_COMPATIBLE_API_KEY:
            self.register_provider(
                AnthropicCompatibleLLMProvider(
                    api_key=self._settings.ANTHROPIC_COMPATIBLE_API_KEY,
                    base_url=self._settings.ANTHROPIC_COMPATIBLE_BASE_URL,
                    default_model=model_override or "claude-3-5-sonnet-latest",
                    timeout_seconds=timeout,
                )
            )

    def register_provider(self, provider: LLMProviderInterface) -> None:
        """Register or replace an LLM provider adapter in the gateway registry."""
        self._registry.register(provider)

    def list_available_providers(self) -> list[str]:
        """Return currently registered provider names."""
        return self._registry.list_providers()

    def get_provider(self, provider_name: str | None = None) -> LLMProviderInterface:
        """Resolve the requested or configured provider adapter."""
        name = provider_name or self._settings.OPTIONAL_AI_PROVIDER
        if name == "none" or not name:
            raise LLMNotConfiguredError(
                message=(
                    "No LLM provider is configured. Set OPTIONAL_AI_PROVIDER "
                    "(e.g. 'ollama') or supply optional provider credentials."
                )
            )
        return self._registry.get(name)

    async def complete(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        """Execute a non-streaming completion via the selected provider adapter."""
        provider = self.get_provider(provider_name)
        return await provider.generate_chat_completion(
            messages=messages,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    async def stream(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        """Stream response tokens from the selected provider adapter."""
        provider = self.get_provider(provider_name)
        async for token in provider.stream_chat_completion(
            messages=messages,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        ):
            yield token

    async def check_providers_health(self) -> dict[str, dict[str, Any]]:
        """Return health summaries for all registered providers."""
        return await self._registry.check_all_health()
