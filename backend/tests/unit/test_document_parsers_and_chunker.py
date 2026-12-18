"""Unit tests for PDF, DOCX, PPTX, CSV/XLSX, and text parsers + TextChunker."""

import uuid
from io import BytesIO

import pandas as pd
import pymupdf
import pytest
from docx import Document as DocxDocument
from pptx import Presentation

from app.core.exceptions import BadRequestException
from app.services.documents.chunker import TextChunker
from app.services.documents.parsers import build_default_parser_registry


def _make_pdf_bytes(text_pages: list[str]) -> bytes:
    doc = pymupdf.open()
    for page_text in text_pages:
        page = doc.new_page()
        page.insert_text((72, 72), page_text)
    buf = doc.tobytes()
    doc.close()
    return buf


def _make_docx_bytes(paragraph_text: str) -> bytes:
    doc = DocxDocument()
    doc.add_paragraph(paragraph_text)
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Department"
    table.cell(0, 1).text = "Security"
    out = BytesIO()
    doc.save(out)
    return out.getvalue()


def _make_pptx_bytes(slide_title: str, notes_text: str) -> bytes:
    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[1])
    slide.shapes.title.text = slide_title
    slide.notes_slide.notes_text_frame.text = notes_text
    out = BytesIO()
    prs.save(out)
    return out.getvalue()


def _make_xlsx_bytes(df: pd.DataFrame) -> bytes:
    out = BytesIO()
    with pd.ExcelWriter(out, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Policies", index=False)
    return out.getvalue()


def test_all_supported_parsers_extract_text_and_metadata() -> None:
    registry = build_default_parser_registry()

    pdf_sections = registry.parse(
        _make_pdf_bytes(["Quarterly security audit summary.", "Page two compliance details."]),
        "audit.pdf",
    )
    assert len(pdf_sections) == 2
    assert "Quarterly security audit summary." in pdf_sections[0].text
    assert pdf_sections[0].metadata["page"] == 1
    assert pdf_sections[1].metadata["page"] == 2

    docx_sections = registry.parse(
        _make_docx_bytes("Zero-trust authentication policy."), "policy.docx"
    )
    assert len(docx_sections) == 1
    assert "Zero-trust authentication policy." in docx_sections[0].text
    assert "Department | Security" in docx_sections[0].text

    pptx_sections = registry.parse(
        _make_pptx_bytes("Q4 AI Architecture", "Discuss pgvector scaling."), "deck.pptx"
    )
    assert len(pptx_sections) == 1
    assert "Q4 AI Architecture" in pptx_sections[0].text
    assert "Notes: Discuss pgvector scaling." in pptx_sections[0].text
    assert pptx_sections[0].metadata["slide"] == 1

    csv_sections = registry.parse(b"team,owner\nAI,Deepak\nUI,Rakshana\n", "owners.csv")
    assert len(csv_sections) == 1
    assert "team: AI, owner: Deepak" in csv_sections[0].text

    df = pd.DataFrame([{"control": "MFA", "status": "Required"}])
    xlsx_sections = registry.parse(_make_xlsx_bytes(df), "controls.xlsx")
    assert len(xlsx_sections) == 1
    assert "control: MFA, status: Required" in xlsx_sections[0].text
    assert xlsx_sections[0].metadata["sheet"] == "Policies"

    md_sections = registry.parse(b"# Handbook\nWelcome to Enterprise AI.", "README.md")
    assert len(md_sections) == 1
    assert "Welcome to Enterprise AI." in md_sections[0].text


def test_parser_registry_rejects_unsupported_or_corrupt_files() -> None:
    registry = build_default_parser_registry()
    with pytest.raises(BadRequestException):
        registry.parse(b"binary", "malware.exe")

    with pytest.raises(BadRequestException):
        registry.parse(b"not-a-real-pdf", "broken.pdf")


def test_text_chunker_builds_overlapping_chunk_dtos() -> None:
    registry = build_default_parser_registry()
    long_text = " ".join(f"word{i}" for i in range(120))
    sections = registry.parse(long_text.encode("utf-8"), "notes.txt")

    chunker = TextChunker(chunk_size=120, chunk_overlap=30)
    dtos = chunker.build_chunk_dtos(
        sections=sections,
        document_id=uuid.uuid4(),
        organization_id=uuid.uuid4(),
        knowledge_base_id=uuid.uuid4(),
    )
    assert len(dtos) > 1
    assert [d.chunk_index for d in dtos] == list(range(len(dtos)))
    assert all(d.metadata["source"] == "notes.txt" for d in dtos)
