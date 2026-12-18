"""Lightweight conversational intent classifier to route small talk cleanly away from RAG."""

import re
from typing import Literal

ChatIntent = Literal["conversational", "knowledge_query"]

_PUNCT_RE = re.compile(r"[^\w\s']")
_SPACE_RE = re.compile(r"\s+")

_CONVERSATIONAL_EXACT_PHRASES = frozenset(
    {
        "hi",
        "hii",
        "hiii",
        "hello",
        "hey",
        "heyy",
        "heyyy",
        "hey there",
        "hi there",
        "hello there",
        "good morning",
        "good afternoon",
        "good evening",
        "good night",
        "how are you",
        "how are u",
        "hows it going",
        "how is it going",
        "thanks",
        "thank you",
        "thank you so much",
        "thanks a lot",
        "thank u",
        "thx",
        "ty",
        "enough",
        "enough thank you",
        "enough thanks",
        "thats enough",
        "that's enough",
        "thats enough thank you",
        "that's enough thank you",
        "thats all",
        "that's all",
        "thats all thank you",
        "that's all thank you",
        "nothing else",
        "no more questions",
        "im good",
        "i'm good",
        "im done",
        "i'm done",
        "done",
        "all good",
        "got it",
        "understood",
        "makes sense",
        "sounds good",
        "ok",
        "okay",
        "ok thanks",
        "okay thanks",
        "ok thank you",
        "okay thank you",
        "cool",
        "cool thanks",
        "great",
        "great thanks",
        "great thank you",
        "awesome",
        "nice",
        "perfect",
        "bye",
        "goodbye",
        "see you",
        "take care",
    }
)

_CONVERSATIONAL_TOKENS = frozenset(
    {
        "hi",
        "hii",
        "hiii",
        "hello",
        "hey",
        "heyy",
        "there",
        "good",
        "morning",
        "afternoon",
        "evening",
        "night",
        "thanks",
        "thank",
        "you",
        "u",
        "so",
        "much",
        "a",
        "lot",
        "thx",
        "ty",
        "enough",
        "thats",
        "that's",
        "all",
        "nothing",
        "else",
        "done",
        "ok",
        "okay",
        "cool",
        "great",
        "awesome",
        "nice",
        "perfect",
        "got",
        "it",
        "bye",
        "goodbye",
        "see",
        "ya",
        "please",
        "sir",
        "buddy",
        "bot",
        "ai",
    }
)

_PLEASANTRY_QUESTIONS = frozenset({"how are you", "how are u", "how is it going", "hows it going"})


class ConversationIntentRouter:
    """Distinguishes standalone conversational turns from knowledge-seeking queries."""

    def classify_intent(self, message: str) -> ChatIntent:
        """Return 'conversational' for standalone greetings/closings, else 'knowledge_query'."""
        raw = message.strip()
        if not raw or len(raw) > 60:
            return "knowledge_query"

        cleaned = _SPACE_RE.sub(" ", _PUNCT_RE.sub(" ", raw.lower())).strip()
        if not cleaned:
            return "knowledge_query"

        if "?" in raw and cleaned not in _PLEASANTRY_QUESTIONS:
            return "knowledge_query"

        if cleaned in _CONVERSATIONAL_EXACT_PHRASES:
            return "conversational"

        tokens = cleaned.split(" ")
        if 1 <= len(tokens) <= 5 and all(token in _CONVERSATIONAL_TOKENS for token in tokens):
            # Require at least one clear greeting/closing/acknowledgment anchor token
            anchors = {
                "hi",
                "hii",
                "hiii",
                "hello",
                "hey",
                "heyy",
                "thanks",
                "thank",
                "thx",
                "ty",
                "ok",
                "okay",
                "bye",
                "goodbye",
                "enough",
                "cool",
                "great",
                "awesome",
                "perfect",
            }
            if any(token in anchors for token in tokens):
                return "conversational"

        return "knowledge_query"
