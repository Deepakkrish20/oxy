"""Notion workspace connector syncing pages and databases via Notion API v1."""

import re
from typing import Any

import httpx

from app.core.exceptions import BadRequestException, ExternalServiceException
from app.services.connectors.base import ExternalConnectorInterface, SyncedResource

_NOTION_VERSION = "2022-06-28"
_SLUG_RE = re.compile(r"[^a-z0-9]+")


def _extract_rich_text(items: list[dict[str, Any]] | None) -> str:
    if not items:
        return ""
    return "".join(str(part.get("plain_text", "")) for part in items).strip()


def _extract_page_title(page: dict[str, Any]) -> str:
    properties = page.get("properties") or {}
    for prop in properties.values():
        if isinstance(prop, dict) and prop.get("type") == "title":
            title = _extract_rich_text(prop.get("title"))
            if title:
                return title
    return f"Notion Page {str(page.get('id', ''))[:8]}"


def _render_block_line(block: dict[str, Any]) -> str:
    btype = str(block.get("type", ""))
    data = block.get(btype) or {}
    text = _extract_rich_text(data.get("rich_text"))
    if not text:
        return ""
    if btype == "heading_1":
        return f"# {text}"
    if btype == "heading_2":
        return f"## {text}"
    if btype == "heading_3":
        return f"### {text}"
    if btype == "bulleted_list_item":
        return f"- {text}"
    if btype == "numbered_list_item":
        return f"1. {text}"
    if btype == "to_do":
        mark = "x" if data.get("checked") else " "
        return f"- [{mark}] {text}"
    if btype == "quote":
        return f"> {text}"
    if btype == "code":
        lang = str(data.get("language", "") or "").strip()
        return f"```{lang}\n{text}\n```"
    return text


class NotionConnector(ExternalConnectorInterface):
    """Fetches Notion pages and block hierarchies as Markdown documents."""

    connector_type = "notion"
    display_name = "Notion Workspace"
    description = "Sync accessible Notion pages or database entries via an Integration token."

    def __init__(
        self,
        api_base_url: str = "https://api.notion.com/v1",
        timeout_seconds: float = 20.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api_base_url = api_base_url.rstrip("/")
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def validate_config(self, config: dict[str, Any]) -> None:
        token = str(config.get("token", "")).strip()
        if not token:
            raise BadRequestException("NotionConnector requires an integration 'token'.")

    async def _list_pages(
        self, client: httpx.AsyncClient, headers: dict[str, str], config: dict[str, Any]
    ) -> list[dict[str, Any]]:
        max_pages = min(int(config.get("max_pages", 50)), 200)
        database_id = str(config.get("database_id", "")).strip()
        page_ids = config.get("page_ids") or []

        if isinstance(page_ids, list) and page_ids:
            pages: list[dict[str, Any]] = []
            for pid in page_ids[:max_pages]:
                resp = await client.get(
                    f"{self._api_base_url}/pages/{str(pid).strip()}",
                    headers=headers,
                )
                resp.raise_for_status()
                pages.append(resp.json())
            return pages

        endpoint = (
            f"{self._api_base_url}/databases/{database_id}/query"
            if database_id
            else f"{self._api_base_url}/search"
        )
        body: dict[str, Any] = {"page_size": min(100, max_pages)}
        if not database_id:
            body["filter"] = {"value": "page", "property": "object"}

        pages = []
        cursor: str | None = None
        while len(pages) < max_pages:
            req_body = dict(body)
            if cursor:
                req_body["start_cursor"] = cursor
            resp = await client.post(endpoint, json=req_body, headers=headers)
            resp.raise_for_status()
            payload = resp.json()
            pages.extend(payload.get("results", []))
            if not payload.get("has_more") or not payload.get("next_cursor"):
                break
            cursor = str(payload["next_cursor"])
        return pages[:max_pages]

    async def _fetch_block_lines(
        self, client: httpx.AsyncClient, headers: dict[str, str], block_id: str, depth: int = 0
    ) -> list[str]:
        if depth > 2:
            return []
        lines: list[str] = []
        cursor: str | None = None
        while True:
            params: dict[str, Any] = {"page_size": 100}
            if cursor:
                params["start_cursor"] = cursor
            resp = await client.get(
                f"{self._api_base_url}/blocks/{block_id}/children",
                params=params,
                headers=headers,
            )
            resp.raise_for_status()
            payload = resp.json()
            for block in payload.get("results", []):
                rendered = _render_block_line(block)
                if rendered:
                    lines.append(rendered)
                if block.get("has_children") and block.get("id"):
                    lines.extend(
                        await self._fetch_block_lines(
                            client, headers, str(block["id"]), depth=depth + 1
                        )
                    )
            if not payload.get("has_more") or not payload.get("next_cursor"):
                break
            cursor = str(payload["next_cursor"])
        return lines

    async def fetch_resources(self, config: dict[str, Any]) -> list[SyncedResource]:
        self.validate_config(config)
        token = str(config.get("token", "")).strip()
        headers = {
            "Authorization": f"Bearer {token}",
            "Notion-Version": _NOTION_VERSION,
            "Content-Type": "application/json",
        }

        try:
            async with httpx.AsyncClient(
                timeout=self._timeout_seconds, transport=self._transport
            ) as client:
                pages = await self._list_pages(client, headers, config)
                resources: list[SyncedResource] = []
                for page in pages:
                    page_id = str(page.get("id", "")).strip()
                    if not page_id:
                        continue
                    title = _extract_page_title(page)
                    block_lines = await self._fetch_block_lines(client, headers, page_id)
                    body_md = f"# {title}\n\n" + "\n\n".join(block_lines) if block_lines else title
                    slug = _SLUG_RE.sub("-", title.lower()).strip("-") or page_id[:8]

                    resources.append(
                        SyncedResource(
                            filename=f"{slug[:80]}.md",
                            title=title,
                            content_bytes=body_md.encode("utf-8"),
                            content_type="text/markdown",
                            source_url=str(page.get("url") or f"https://www.notion.so/{page_id}"),
                            external_id=f"notion:{page_id}",
                            metadata={
                                "connector": self.connector_type,
                                "notion_page_id": page_id,
                                "last_edited_time": page.get("last_edited_time"),
                            },
                        )
                    )
                return resources
        except httpx.HTTPError as exc:
            raise ExternalServiceException(
                "Notion connector request failed.",
                details=type(exc).__name__,
            ) from exc
