"""CSV and Excel (.xlsx) tabular extractor using pandas."""

from io import BytesIO
from pathlib import Path

import pandas as pd

from app.core.exceptions import BadRequestException
from app.services.documents.parsers.base import DocumentParserInterface, ExtractedSection


class TabularParser(DocumentParserInterface):
    """Converts CSV and Excel spreadsheets into structured text sections."""

    supported_extensions = (".csv", ".xlsx")

    def __init__(self, rows_per_section: int = 25) -> None:
        self._rows_per_section = rows_per_section

    def _dataframe_to_sections(
        self, df: pd.DataFrame, filename: str, file_type: str, sheet: str | None = None
    ) -> list[ExtractedSection]:
        if df.empty:
            return []

        df = df.fillna("")
        columns = [str(col) for col in df.columns]
        sections: list[ExtractedSection] = []

        for start in range(0, len(df), self._rows_per_section):
            batch = df.iloc[start : start + self._rows_per_section]
            lines = [
                ", ".join(f"{col}: {row[col]}" for col in columns if str(row[col]).strip() != "")
                for _, row in batch.iterrows()
            ]
            text = "\n".join(line for line in lines if line).strip()
            if text:
                meta: dict[str, object] = {
                    "source": filename,
                    "file_type": file_type,
                    "row_start": start + 1,
                    "row_end": start + len(batch),
                }
                if sheet is not None:
                    meta["sheet"] = sheet
                sections.append(ExtractedSection(text=text, metadata=meta))
        return sections

    def parse(self, data: bytes, filename: str) -> list[ExtractedSection]:
        ext = Path(filename).suffix.lower()
        try:
            if ext == ".csv":
                df = pd.read_csv(BytesIO(data))
                return self._dataframe_to_sections(df, filename, "csv")

            sheets = pd.read_excel(BytesIO(data), sheet_name=None, engine="openpyxl")
            sections: list[ExtractedSection] = []
            for sheet_name, df in sheets.items():
                sections.extend(
                    self._dataframe_to_sections(df, filename, "xlsx", sheet=str(sheet_name))
                )
            return sections
        except Exception as exc:
            raise BadRequestException(
                f"Failed to parse tabular file '{filename}'.", details=str(exc)
            ) from exc
