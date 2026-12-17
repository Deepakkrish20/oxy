"""Thread-safe in-memory registry for configured LLM provider adapters."""

from typing import Any

from app.services.llm.base import LLMProviderInterface
from app.services.llm.errors import LLMNotConfiguredError


class LLMProviderRegistry:
    """Stores and resolves named LLM provider adapters without vendor coupling."""

    def __init__(self) -> None:
        self._providers: dict[str, LLMProviderInterface] = {}

    def register(self, provider: LLMProviderInterface) -> None:
        """Register or replace an adapter keyed by its provider_name."""
        self._providers[provider.provider_name] = provider

    def unregister(self, provider_name: str) -> None:
        """Remove a registered provider if present."""
        self._providers.pop(provider_name, None)

    def has_provider(self, provider_name: str) -> bool:
        """Return whether a named provider is currently registered."""
        return provider_name in self._providers

    def list_providers(self) -> list[str]:
        """Return sorted names of currently registered providers."""
        return sorted(self._providers.keys())

    def get(self, provider_name: str) -> LLMProviderInterface:
        """Return the registered adapter or raise a clear configuration exception."""
        if provider_name not in self._providers:
            raise LLMNotConfiguredError(
                message=(
                    f"LLM provider '{provider_name}' is not registered or missing credentials."
                ),
                code="LLM_PROVIDER_UNAVAILABLE",
            )
        return self._providers[provider_name]

    async def check_all_health(self) -> dict[str, dict[str, Any]]:
        """Run health checks across all registered providers."""
        results: dict[str, dict[str, Any]] = {}
        for name, provider in self._providers.items():
            results[name] = await provider.check_health()
        return results
