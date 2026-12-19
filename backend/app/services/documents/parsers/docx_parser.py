"""Microsoft Word (.docx) extractor using python-docx."""

from io import BytesIO

from docx import Document as DocxDocument

from app.core.exceptions import BadRequestException
from app.services.documents.parsers.base import DocumentParserInterface, ExtractedSection


class DocxParser(DocumentParserInterface):
    """Extracts paragraphs and table rows from DOCX files."""

    supported_extensions = (".docx",)

    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        try:
            doc = DocxDocument(BytesIO(data))
        except Exception as exc:
            raise BadRequestException(
                f"Failed to parse DOCX document '{filename}'.", details=str(exc)
            ) from exc

        blocks: list[str] = []
        for para in doc.paragraphs:
            text = para.text.strip()
            if text:
                blocks.append(text)

        for table in doc.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if cells:
                    blocks.append(" | ".join(cells))

        combined = "\n\n".join(blocks).strip()
        if not combined:
            return []

        return [
            ExtractedSection(
                text=combined,
                metadata={"source": filename, "file_type": "docx"},
            )
        ]
