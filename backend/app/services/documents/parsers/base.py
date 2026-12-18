"""Abstract document parser contract and extension-based parser registry."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.core.exceptions import BadRequestException


@dataclass(frozen=True)
class ExtractedSection:
    """Normalized text segment extracted from a document with structural metadata."""

    text: str
    metadata: dict[str, Any] = field(default_factory=dict)


class DocumentParserInterface(ABC):
    """Contract implemented by format-specific document extractors."""

    supported_extensions: tuple[str, ...]

    @abstractmethod
    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        """Extract non-empty text sections from raw file bytes."""


class ParserRegistry:
    """Resolves file extensions to registered DocumentParserInterface instances."""

    def __init__(self) -> None:
        self._parsers: dict[str, DocumentParserInterface] = {}

    def register(self, parser: DocumentParserInterface) -> None:
        """Register a parser for each of its supported lowercase extensions."""
        for ext in parser.supported_extensions:
            normalized = ext.lower() if ext.startswith(".") else f".{ext.lower()}"
            self._parsers[normalized] = parser

    def supported_extensions(self) -> list[str]:
        """Return sorted list of supported file extensions."""
        return sorted(self._parsers.keys())

    def is_supported(self, filename: str) -> bool:
        """Return True if filename has a supported extension."""
        ext = Path(filename).suffix.lower()
        return ext in self._parsers

    def get_parser(self, filename: str) -> DocumentParserInterface:
        """Resolve a parser by filename extension or raise BadRequestException."""
        ext = Path(filename).suffix.lower()
        if ext not in self._parsers:
            allowed = ", ".join(self.supported_extensions())
            raise BadRequestException(
                f"Unsupported file format '{ext or 'none'}'. Supported formats: {allowed}."
            )
        return self._parsers[ext]

    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        """Parse raw bytes using the parser registered for filename."""
        parser = self.get_parser(filename)
        return parser.parse(data, filename)
