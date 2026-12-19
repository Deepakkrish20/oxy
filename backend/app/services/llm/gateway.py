"""Provider-independent LLM gateway with multi-provider routing and resilient fallback."""

import logging
from collections.abc import AsyncIterator
from typing import Any

from app.core.config import Settings, get_settings
from app.services.llm.base import ChatMessage, LLMProviderInterface, LLMResponse
from app.services.llm.errors import (
    LLMNotConfiguredError,
    LLMProviderError,
    LLMRateLimitError,
    LLMTimeoutError,
)
from app.services.llm.factory import build_llm_provider_adapter
from app.services.llm.registry import LLMProviderRegistry

logger = logging.getLogger(__name__)


class LLMGateway:
    """Facade managing provider registration, tenant overrides, fallback, and streaming."""

    def __init__(
        self,
        settings: Settings | None = None,
        registry: LLMProviderRegistry | None = None,
        default_provider_name: str | None = None,
        fallback_order: list[str] | None = None,
    ) -> None:
        self._settings = settings or get_settings()
        self._registry = registry or LLMProviderRegistry()
        self._default_provider_name = default_provider_name
        self._fallback_order: list[str] = list(fallback_order or [])
        self._register_configured_providers()

    def _register_configured_providers(self) -> None:
        timeout = self._settings.LLM_TIMEOUT_SECONDS
        active_provider = self._settings.OPTIONAL_AI_PROVIDER
        model_override = self._settings.OPTIONAL_MODEL_NAME or None

        if active_provider == "ollama":
            self.register_provider(
                build_llm_provider_adapter(
                    "ollama",
                    base_url=self._settings.OLLAMA_BASE_URL,
                    default_model=model_override or "llama3.2",
                    timeout_seconds=timeout,
                )
            )

        if self._settings.GEMINI_API_KEY:
            gemini_model = model_override if active_provider == "gemini" else "gemini-2.0-flash"
            self.register_provider(
                build_llm_provider_adapter(
                    "gemini",
                    api_key=self._settings.GEMINI_API_KEY,
                    base_url=self._settings.GEMINI_BASE_URL,
                    default_model=gemini_model or "gemini-2.0-flash",
                    timeout_seconds=timeout,
                )
            )

        if self._settings.OPENAI_COMPATIBLE_API_KEY or self._settings.OPENAI_COMPATIBLE_BASE_URL:
            openai_model = (
                model_override if active_provider == "openai_compatible" else "gpt-4o-mini"
            )
            self.register_provider(
                build_llm_provider_adapter(
                    "openai_compatible",
                    api_key=self._settings.OPENAI_COMPATIBLE_API_KEY,
                    base_url=self._settings.OPENAI_COMPATIBLE_BASE_URL
                    or "https://api.openai.com/v1",
                    default_model=openai_model or "gpt-4o-mini",
                    timeout_seconds=timeout,
                )
            )

        if self._settings.ANTHROPIC_COMPATIBLE_API_KEY:
            claude_model = (
                model_override
                if active_provider == "anthropic_compatible"
                else "claude-3-5-sonnet-latest"
            )
            self.register_provider(
                build_llm_provider_adapter(
                    "anthropic_compatible",
                    api_key=self._settings.ANTHROPIC_COMPATIBLE_API_KEY,
                    base_url=self._settings.ANTHROPIC_COMPATIBLE_BASE_URL,
                    default_model=claude_model or "claude-3-5-sonnet-latest",
                    timeout_seconds=timeout,
                )
            )

    def register_provider(self, provider: LLMProviderInterface) -> None:
        """Register or replace an LLM provider adapter in the gateway registry."""
        self._registry.register(provider)

    def set_default_provider(self, provider_name: str | None) -> None:
        """Update the preferred default provider key for this gateway instance."""
        self._default_provider_name = provider_name

    def set_fallback_order(self, provider_names: list[str]) -> None:
        """Set ordered backup provider names used when the primary provider fails transiently."""
        self._fallback_order = list(dict.fromkeys(provider_names))

    def list_available_providers(self) -> list[str]:
        """Return currently registered provider names."""
        return self._registry.list_providers()

    def get_provider(self, provider_name: str | None = None) -> LLMProviderInterface:
        """Resolve the requested, tenant-default, or environment-configured provider adapter."""
        name = provider_name or self._default_provider_name or self._settings.OPTIONAL_AI_PROVIDER
        if name == "none" or not name:
            # If fallback providers were explicitly registered dynamically, use first available
            if self._fallback_order:
                for candidate in self._fallback_order:
                    if self._registry.has_provider(candidate):
                        return self._registry.get(candidate)
            raise LLMNotConfiguredError(
                message=(
                    "No LLM provider is configured. Set OPTIONAL_AI_PROVIDER "
                    "(e.g. 'ollama') or configure a provider in workspace settings."
                )
            )
        return self._registry.get(name)

    def _candidate_chain(self, provider_name: str | None) -> list[LLMProviderInterface]:
        primary = self.get_provider(provider_name)
        chain: list[LLMProviderInterface] = [primary]
        # Only fall back automatically when caller did not force a specific explicit provider,
        # or when fallback_order explicitly lists alternative providers.
        if provider_name is None:
            for fallback_name in self._fallback_order:
                is_backup = fallback_name != primary.provider_name
                if is_backup and self._registry.has_provider(fallback_name):
                    chain.append(self._registry.get(fallback_name))
        return chain

    async def complete(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        """Execute a completion via the primary provider, falling back cleanly if configured."""
        candidates = self._candidate_chain(provider_name)
        attempted: list[str] = []
        last_error: Exception | None = None

        for idx, adapter in enumerate(candidates):
            attempted.append(adapter.provider_name)
            target_model = model if idx == 0 else None
            try:
                response = await adapter.generate_chat_completion(
                    messages=messages,
                    model=target_model,
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
                if idx > 0:
                    meta = dict(response.raw_metadata or {})
                    meta["fallback_used"] = True
                    meta["attempted_providers"] = attempted
                    return LLMResponse(
                        content=response.content,
                        model=response.model,
                        provider=response.provider,
                        usage=response.usage,
                        raw_metadata=meta,
                    )
                return response
            except (LLMTimeoutError, LLMRateLimitError, LLMProviderError) as exc:
                last_error = exc
                if idx + 1 < len(candidates):
                    logger.warning(
                        "LLM provider '%s' failed (%s); falling back to '%s'.",
                        adapter.provider_name,
                        exc.code,
                        candidates[idx + 1].provider_name,
                    )
                    continue
                raise

        assert last_error is not None
        raise last_error

    async def stream(
        self,
        messages: list[ChatMessage],
        provider_name: str | None = None,
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        """Stream response tokens, falling back before first token if primary fails."""
        candidates = self._candidate_chain(provider_name)

        for idx, adapter in enumerate(candidates):
            target_model = model if idx == 0 else None
            emitted_any = False
            try:
                async for token in adapter.stream_chat_completion(
                    messages=messages,
                    model=target_model,
                    temperature=temperature,
                    max_tokens=max_tokens,
                ):
                    emitted_any = True
                    yield token
                return
            except (LLMTimeoutError, LLMRateLimitError, LLMProviderError) as exc:
                if not emitted_any and idx + 1 < len(candidates):
                    logger.warning(
                        "LLM stream '%s' failed before first token (%s); falling back to '%s'.",
                        adapter.provider_name,
                        exc.code,
                        candidates[idx + 1].provider_name,
                    )
                    continue
                raise

    async def discover_models(self) -> dict[str, list[str]]:
        """Return live/available models keyed by registered provider name."""
        catalog: dict[str, list[str]] = {}
        for name in self.list_available_providers():
            adapter = self._registry.get(name)
            catalog[name] = await adapter.list_models()
        return catalog

    async def check_providers_health(self) -> dict[str, dict[str, Any]]:
        """Return health summaries for all registered providers."""
        return await self._registry.check_all_health()
