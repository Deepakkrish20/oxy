"""PDF text extractor using PyMuPDF."""

import pymupdf

from app.core.exceptions import BadRequestException
from app.services.documents.parsers.base import DocumentParserInterface, ExtractedSection


class PyMuPDFParser(DocumentParserInterface):
    """Extracts page-by-page text from PDF documents."""

    supported_extensions = (".pdf",)

    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        sections: list[ExtractedSection] = []
        try:
            with pymupdf.open(stream=data, filetype="pdf") as pdf_doc:
                for page_num, page in enumerate(pdf_doc, start=1):
                    text = page.get_text("text").strip()
                    if text:
                        sections.append(
                            ExtractedSection(
                                text=text,
                                metadata={"source": filename, "page": page_num, "file_type": "pdf"},
                            )
                        )
        except Exception as exc:
            raise BadRequestException(
                f"Failed to parse PDF document '{filename}'.", details=str(exc)
            ) from exc
        return sections
