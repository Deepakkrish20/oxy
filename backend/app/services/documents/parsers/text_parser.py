"""Plain text and Markdown (.txt, .md) extractor."""

from pathlib import Path

from app.core.exceptions import BadRequestException
from app.services.documents.parsers.base import DocumentParserInterface, ExtractedSection


class PlainTextParser(DocumentParserInterface):
    """Extracts UTF-8 text from plain text and Markdown documents."""

    supported_extensions = (".txt", ".md")

    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        try:
            text = data.decode("utf-8").strip()
        except UnicodeDecodeError as exc:
            raise BadRequestException(
                f"File '{filename}' is not valid UTF-8 text.", details=str(exc)
            ) from exc

        if not text:
            return []

        ext = Path(filename).suffix.lstrip(".").lower() or "txt"
        return [
            ExtractedSection(
                text=text,
                metadata={"source": filename, "file_type": ext},
            )
        ]
