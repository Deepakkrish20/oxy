"""Shared source-type and origin URL derivation for indexed documents."""


def derive_source_type(
    *,
    content_type: str | None,
    title: str | None,
    external_source_id: str | None,
) -> tuple[str, str | None]:
    """Return normalized (source_type, source_url) from document metadata."""
    ext = (external_source_id or "").strip()
    if ext.startswith(("http://", "https://")):
        return "web", ext
    if ext.startswith("gdrive:"):
        return "google_drive", None
    if ext.startswith("notion:"):
        return "notion", None
    if ext.startswith("slack:"):
        return "slack", None
    if ext.startswith("github:"):
        return "github", None

    ct = (content_type or "").lower()
    title_lower = (title or "").lower()
    if "pdf" in ct or title_lower.endswith(".pdf"):
        return "pdf", None
    if "word" in ct or title_lower.endswith((".docx", ".doc")):
        return "word", None
    if (
        "csv" in ct
        or "excel" in ct
        or "spreadsheet" in ct
        or title_lower.endswith((".csv", ".xlsx", ".xls"))
    ):
        return "sheet", None
    if "presentation" in ct or title_lower.endswith((".pptx", ".ppt")):
        return "slides", None
    return "file", None
