"""Document parser registry and format-specific extractors."""

from app.services.documents.parsers.base import (
    DocumentParserInterface,
    ExtractedSection,
    ParserRegistry,
)
from app.services.documents.parsers.docx_parser import DocxParser
from app.services.documents.parsers.pdf_parser import PyMuPDFParser
from app.services.documents.parsers.pptx_parser import PptxParser
from app.services.documents.parsers.tabular_parser import TabularParser
from app.services.documents.parsers.text_parser import PlainTextParser


def build_default_parser_registry() -> ParserRegistry:
    """Create a ParserRegistry pre-populated with all supported enterprise parsers."""
    registry = ParserRegistry()
    registry.register(PyMuPDFParser())
    registry.register(DocxParser())
    registry.register(PptxParser())
    registry.register(TabularParser())
    registry.register(PlainTextParser())
    return registry


__all__ = [
    "DocumentParserInterface",
    "DocxParser",
    "ExtractedSection",
    "ParserRegistry",
    "PlainTextParser",
    "PptxParser",
    "PyMuPDFParser",
    "TabularParser",
    "build_default_parser_registry",
]
