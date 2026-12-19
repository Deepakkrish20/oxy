"""Bounded multi-turn conversation history formatting for LLM prompt construction."""

from collections.abc import Sequence
from typing import Protocol

from app.services.llm.base import ChatMessage

_SUPPORTED_HISTORY_ROLES = {"user", "assistant"}


class MessageRecordLike(Protocol):
    """Minimal structural interface for persisted conversation turn records."""

    role: str
    content: str


class ConversationHistoryBuilder:
    """Selects recent user/assistant turns within a bounded turn and character budget."""

    def __init__(self, max_messages: int = 8, max_chars: int = 6000) -> None:
        self._max_messages = max_messages
        self._max_chars = max_chars

    def build(self, messages: Sequence[MessageRecordLike]) -> list[ChatMessage]:
        """Convert chronological message records into bounded ChatMessage history."""
        eligible = [
            msg
            for msg in messages
            if msg.role in _SUPPORTED_HISTORY_ROLES and msg.content and msg.content.strip()
        ]
        if not eligible or self._max_messages <= 0:
            return []

        recent = eligible[-self._max_messages :]
        selected_reversed: list[ChatMessage] = []
        used_chars = 0

        for msg in reversed(recent):
            text = msg.content.strip()
            if selected_reversed and (used_chars + len(text) > self._max_chars):
                break
            selected_reversed.append(
                ChatMessage(
                    role=msg.role,  # type: ignore[arg-type]
                    content=text,
                )
            )
            used_chars += len(text)

        selected_reversed.reverse()
        return selected_reversed
