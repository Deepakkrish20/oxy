"""PowerPoint (.pptx) extractor using python-pptx."""

from io import BytesIO

from pptx import Presentation

from app.core.exceptions import BadRequestException
from app.services.documents.parsers.base import DocumentParserInterface, ExtractedSection


class PptxParser(DocumentParserInterface):
    """Extracts slide text frames and speaker notes per slide."""

    supported_extensions = (".pptx",)

    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        try:
            prs = Presentation(BytesIO(data))
        except Exception as exc:
            raise BadRequestException(
                f"Failed to parse PPTX presentation '{filename}'.", details=str(exc)
            ) from exc

        sections: list[ExtractedSection] = []
        for slide_idx, slide in enumerate(prs.slides, start=1):
            parts: list[str] = []
            for shape in slide.shapes:
                if getattr(shape, "has_text_frame", False) and shape.text_frame is not None:
                    text = shape.text_frame.text.strip()
                    if text:
                        parts.append(text)
                elif getattr(shape, "has_table", False) and shape.table is not None:
                    for row in shape.table.rows:
                        cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                        if cells:
                            parts.append(" | ".join(cells))

            if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
                notes = slide.notes_slide.notes_text_frame.text.strip()
                if notes:
                    parts.append(f"Notes: {notes}")

            combined = "\n".join(parts).strip()
            if combined:
                sections.append(
                    ExtractedSection(
                        text=combined,
                        metadata={"source": filename, "slide": slide_idx, "file_type": "pptx"},
                    )
                )
        return sections
