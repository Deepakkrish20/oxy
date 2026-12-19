"""Abstract LLM provider interface and canonical message/completion types."""

from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class ChatMessage:
    """Provider-agnostic chat turn."""

    role: str
    content: str


@dataclass(frozen=True)
class LLMResponse:
    """Normalized completion payload across all LLM providers."""

    content: str
    model: str
    provider: str
    usage: dict[str, int] = field(default_factory=dict)
    raw_metadata: dict[str, Any] = field(default_factory=dict)


class LLMProviderInterface(ABC):
    """Contract implemented by all interchangeable LLM provider adapters."""

    provider_name: str
    default_model: str

    @abstractmethod
    async def generate_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> LLMResponse:
        """Execute a non-streaming chat completion."""

    @abstractmethod
    def stream_chat_completion(
        self,
        messages: list[ChatMessage],
        model: str | None = None,
        temperature: float = 0.2,
        max_tokens: int | None = None,
    ) -> AsyncIterator[str]:
        """Yield streamed response tokens for real-time chat UX."""

    @abstractmethod
    async def check_health(self) -> dict[str, Any]:
        """Verify provider availability."""

    async def list_models(self) -> list[str]:
        """Return available model identifiers supported by this provider instance."""
        return [self.default_model] if self.default_model else []
