"""GitHub repository connector fetching supported documentation files via GitHub API."""

import base64
from pathlib import Path
from typing import Any

import httpx

from app.core.exceptions import BadRequestException, ExternalServiceException
from app.services.connectors.base import ExternalConnectorInterface, SyncedResource

_SUPPORTED_EXTS = {".md", ".txt", ".csv"}


class GitHubConnector(ExternalConnectorInterface):
    """Fetches documentation files from a GitHub repository path via REST API."""

    connector_type = "github"
    display_name = "GitHub Repository"
    description = "Sync Markdown/text files from a GitHub repository directory."

    def __init__(
        self,
        api_base_url: str = "https://api.github.com",
        timeout_seconds: float = 15.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api_base_url = api_base_url.rstrip("/")
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def validate_config(self, config: dict[str, Any]) -> None:
        owner = str(config.get("owner", "")).strip()
        repo = str(config.get("repo", "")).strip()
        if not owner or not repo:
            raise BadRequestException("GitHubConnector requires 'owner' and 'repo'.")

    async def fetch_resources(self, config: dict[str, Any]) -> list[SyncedResource]:
        self.validate_config(config)
        owner = str(config.get("owner", "")).strip()
        repo = str(config.get("repo", "")).strip()
        path = str(config.get("path", "")).strip("/")
        ref = str(config.get("ref", "main")).strip()
        token = str(config.get("token", "")).strip()

        headers = {"Accept": "application/vnd.github+json", "User-Agent": "EnterpriseAI-Sync"}
        if token:
            headers["Authorization"] = f"Bearer {token}"

        url = f"{self._api_base_url}/repos/{owner}/{repo}/contents/{path}"
        try:
            async with httpx.AsyncClient(
                timeout=self._timeout_seconds, transport=self._transport
            ) as client:
                resp = await client.get(url, params={"ref": ref}, headers=headers)
                resp.raise_for_status()
                items = resp.json()
                if isinstance(items, dict):
                    items = [items]

                resources: list[SyncedResource] = []
                for entry in items:
                    if entry.get("type") != "file":
                        continue
                    name = str(entry.get("name", ""))
                    if Path(name).suffix.lower() not in _SUPPORTED_EXTS:
                        continue

                    if entry.get("content") and entry.get("encoding") == "base64":
                        raw_bytes = base64.b64decode(entry["content"])
                    elif entry.get("download_url"):
                        file_resp = await client.get(entry["download_url"], headers=headers)
                        file_resp.raise_for_status()
                        raw_bytes = file_resp.content
                    else:
                        continue

                    if not raw_bytes:
                        continue
                    resources.append(
                        SyncedResource(
                            filename=name,
                            title=f"{owner}/{repo}/{entry.get('path', name)}",
                            content_bytes=raw_bytes,
                            content_type="text/plain",
                            source_url=str(entry.get("html_url") or url),
                            external_id=f"github:{owner}/{repo}/{ref}/{entry.get('path', name)}",
                            metadata={
                                "connector": self.connector_type,
                                "repo": f"{owner}/{repo}",
                                "ref": ref,
                            },
                        )
                    )
                return resources
        except httpx.HTTPError as exc:
            raise ExternalServiceException(
                f"GitHub connector request failed for {owner}/{repo}.",
                details=type(exc).__name__,
            ) from exc
