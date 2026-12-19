"""Google Drive connector syncing Workspace Docs, Sheets, Slides, and files via Drive API v3."""

from pathlib import Path
from typing import Any

import httpx

from app.core.exceptions import BadRequestException, ExternalServiceException
from app.services.connectors.base import ExternalConnectorInterface, SyncedResource

_GOOGLE_EXPORT_MAP: dict[str, tuple[str, str, str]] = {
    "application/vnd.google-apps.document": ("text/plain", ".txt", "text/plain"),
    "application/vnd.google-apps.spreadsheet": ("text/csv", ".csv", "text/csv"),
    "application/vnd.google-apps.presentation": ("text/plain", ".txt", "text/plain"),
}

_SUPPORTED_BINARY_EXTS = {".pdf", ".docx", ".pptx", ".csv", ".xlsx", ".xls", ".txt", ".md"}


class GoogleDriveConnector(ExternalConnectorInterface):
    """Fetches documents from Google Drive folders/drives using OAuth2 REST endpoints."""

    connector_type = "google_drive"
    display_name = "Google Drive"
    description = "Sync Google Docs, Sheets, Slides, PDFs, and Office files from a Drive folder."

    def __init__(
        self,
        api_base_url: str = "https://www.googleapis.com/drive/v3",
        oauth_token_url: str = "https://oauth2.googleapis.com/token",
        timeout_seconds: float = 20.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api_base_url = api_base_url.rstrip("/")
        self._oauth_token_url = oauth_token_url
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def validate_config(self, config: dict[str, Any]) -> None:
        access_token = str(config.get("access_token", "")).strip()
        refresh_token = str(config.get("refresh_token", "")).strip()
        if not access_token and not refresh_token:
            raise BadRequestException(
                "GoogleDriveConnector requires an 'access_token' or 'refresh_token'."
            )
        if refresh_token and (
            not str(config.get("client_id", "")).strip()
            or not str(config.get("client_secret", "")).strip()
        ):
            raise BadRequestException(
                "GoogleDriveConnector requires 'client_id' and 'client_secret' "
                "with 'refresh_token'."
            )

    async def _resolve_access_token(
        self, client: httpx.AsyncClient, config: dict[str, Any]
    ) -> str:
        direct_token = str(config.get("access_token", "")).strip()
        refresh_token = str(config.get("refresh_token", "")).strip()
        if not refresh_token:
            return direct_token

        resp = await client.post(
            self._oauth_token_url,
            data={
                "client_id": str(config.get("client_id", "")).strip(),
                "client_secret": str(config.get("client_secret", "")).strip(),
                "refresh_token": refresh_token,
                "grant_type": "refresh_token",
            },
        )
        resp.raise_for_status()
        refreshed = str(resp.json().get("access_token", "")).strip()
        if not refreshed:
            raise ExternalServiceException("Google OAuth refresh did not return an access_token.")
        return refreshed

    @staticmethod
    def _build_query(config: dict[str, Any]) -> str:
        clauses = ["trashed = false", "mimeType != 'application/vnd.google-apps.folder'"]
        folder_id = str(config.get("folder_id", "")).strip()
        if folder_id:
            safe_folder = folder_id.replace("'", "\\'")
            clauses.append(f"'{safe_folder}' in parents")
        custom_query = str(config.get("query", "")).strip()
        if custom_query:
            clauses.append(f"({custom_query})")
        return " and ".join(clauses)

    async def fetch_resources(self, config: dict[str, Any]) -> list[SyncedResource]:
        self.validate_config(config)
        max_files = min(int(config.get("max_files", 50)), 200)

        try:
            async with httpx.AsyncClient(
                timeout=self._timeout_seconds, transport=self._transport
            ) as client:
                token = await self._resolve_access_token(client, config)
                headers = {"Authorization": f"Bearer {token}"}

                files: list[dict[str, Any]] = []
                page_token: str | None = None
                while len(files) < max_files:
                    params: dict[str, Any] = {
                        "q": self._build_query(config),
                        "pageSize": min(100, max_files - len(files)),
                        "fields": "nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink)",
                        "supportsAllDrives": "true",
                        "includeItemsFromAllDrives": "true",
                    }
                    if page_token:
                        params["pageToken"] = page_token

                    list_resp = await client.get(
                        f"{self._api_base_url}/files",
                        params=params,
                        headers=headers,
                    )
                    list_resp.raise_for_status()
                    payload = list_resp.json()
                    files.extend(payload.get("files", []))
                    page_token = payload.get("nextPageToken")
                    if not page_token:
                        break

                resources: list[SyncedResource] = []
                for item in files[:max_files]:
                    file_id = str(item.get("id", "")).strip()
                    name = str(item.get("name", "") or f"{file_id}.txt").strip()
                    mime_type = str(item.get("mimeType", "application/octet-stream")).strip()
                    if not file_id:
                        continue

                    if mime_type in _GOOGLE_EXPORT_MAP:
                        export_mime, ext, out_content_type = _GOOGLE_EXPORT_MAP[mime_type]
                        content_resp = await client.get(
                            f"{self._api_base_url}/files/{file_id}/export",
                            params={"mimeType": export_mime},
                            headers=headers,
                        )
                        content_resp.raise_for_status()
                        filename = name if name.lower().endswith(ext) else f"{name}{ext}"
                        content_type = out_content_type
                    else:
                        ext = Path(name).suffix.lower()
                        if ext not in _SUPPORTED_BINARY_EXTS:
                            continue
                        content_resp = await client.get(
                            f"{self._api_base_url}/files/{file_id}",
                            params={"alt": "media", "supportsAllDrives": "true"},
                            headers=headers,
                        )
                        content_resp.raise_for_status()
                        filename = name
                        content_type = mime_type

                    raw_bytes = content_resp.content
                    if not raw_bytes:
                        continue

                    resources.append(
                        SyncedResource(
                            filename=filename,
                            title=name,
                            content_bytes=raw_bytes,
                            content_type=content_type,
                            source_url=str(
                                item.get("webViewLink")
                                or f"https://drive.google.com/file/d/{file_id}/view"
                            ),
                            external_id=f"gdrive:{file_id}",
                            metadata={
                                "connector": self.connector_type,
                                "drive_file_id": file_id,
                                "mime_type": mime_type,
                                "modified_time": item.get("modifiedTime"),
                            },
                        )
                    )
                return resources
        except httpx.HTTPError as exc:
            raise ExternalServiceException(
                "Google Drive connector request failed.",
                details=type(exc).__name__,
            ) from exc
