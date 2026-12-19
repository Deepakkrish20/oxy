"""Web URL connector fetching public HTTP/HTTPS pages into text documents."""

import ipaddress
import re
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.exceptions import BadRequestException, ExternalServiceException
from app.services.connectors.base import ExternalConnectorInterface, SyncedResource


class _TextExtractorParser(HTMLParser):
    """Strips script/style tags and collects visible page text."""

    def __init__(self) -> None:
        super().__init__()
        self._skip_depth = 0
        self._chunks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() in {"script", "style", "noscript", "svg"}:
            self._skip_depth += 1

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() in {"script", "style", "noscript", "svg"} and self._skip_depth > 0:
            self._skip_depth -= 1

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            cleaned = " ".join(data.split())
            if cleaned:
                self._chunks.append(cleaned)

    def get_text(self) -> str:
        return "\n".join(self._chunks).strip()


def _validate_public_http_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise BadRequestException(f"Invalid web URL '{raw_url}'. Only http/https URLs allowed.")

    host = parsed.hostname.lower()
    if host in {"localhost", "127.0.0.1", "::1", "0.0.0.0"}:
        raise BadRequestException("Loopback hosts are blocked for web connector requests.")
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise BadRequestException("Private network IP addresses are blocked.")
    except ValueError:
        pass
    return raw_url.strip()


def _safe_slug(url: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "_", url).strip("_")
    return f"{cleaned[:60] or 'web_page'}.txt"


class WebURLConnector(ExternalConnectorInterface):
    """Fetches one or more public web URLs and extracts clean text for RAG ingestion."""

    connector_type = "web_url"
    display_name = "Web URL"
    description = "Sync public web pages (HTTP/HTTPS) into a knowledge base."

    def __init__(
        self,
        timeout_seconds: float = 15.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def validate_config(self, config: dict[str, Any]) -> None:
        urls = config.get("urls") or ([] if "url" not in config else [config["url"]])
        if not isinstance(urls, list) or not urls:
            raise BadRequestException("WebURLConnector requires 'url' or non-empty 'urls' list.")
        for u in urls:
            _validate_public_http_url(str(u))

    async def fetch_resources(self, config: dict[str, Any]) -> list[SyncedResource]:
        self.validate_config(config)
        urls = config.get("urls") or ([] if "url" not in config else [config["url"]])
        validated_urls = [_validate_public_http_url(str(u)) for u in urls]
        resources: list[SyncedResource] = []

        async with httpx.AsyncClient(
            timeout=self._timeout_seconds,
            follow_redirects=True,
            transport=self._transport,
        ) as client:
            for url in validated_urls:
                try:
                    resp = await client.get(url)
                    resp.raise_for_status()
                except httpx.HTTPError as exc:
                    raise ExternalServiceException(
                        f"Failed to fetch URL '{url}'.", details=type(exc).__name__
                    ) from exc

                content_type = resp.headers.get("content-type", "text/html").split(";")[0].strip()
                if "html" in content_type:
                    parser = _TextExtractorParser()
                    parser.feed(resp.text)
                    extracted = parser.get_text()
                else:
                    extracted = resp.text.strip()

                if not extracted:
                    continue

                resources.append(
                    SyncedResource(
                        filename=_safe_slug(url),
                        title=url,
                        content_bytes=extracted.encode("utf-8"),
                        content_type="text/plain",
                        source_url=url,
                        external_id=f"web_url:{url}",
                        metadata={"connector": self.connector_type, "source_url": url},
                    )
                )
        return resources
