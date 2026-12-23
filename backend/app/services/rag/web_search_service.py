"""Live tenant-scoped Web Search service supporting DuckDuckGo, Tavily, Brave, and Serper."""

import html
import re
from dataclasses import dataclass
from urllib.parse import urlparse
from uuid import UUID

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decrypt_secret
from app.db.models import Organization
from app.schemas.chat import ChatCitation

_ANCHOR_RE = re.compile(
    r'<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>(.*?)</a>',
    re.IGNORECASE | re.DOTALL,
)
_SNIPPET_RE = re.compile(
    r'<a[^>]+class="result__snippet"[^>]*>(.*?)</a>|<div[^>]+class="result__snippet"[^>]*>(.*?)</div>',
    re.IGNORECASE | re.DOTALL,
)
_TAG_RE = re.compile(r"<[^>]+>")


@dataclass(frozen=True)
class WebSearchHit:
    """Normalized live web search result item."""

    title: str
    url: str
    snippet: str


class WebSearchService:
    """Executes tenant-configured web searches while enforcing domain allow/block lists."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_raw_config(self, organization_id: UUID) -> dict:
        org = self._db.execute(
            select(Organization).where(Organization.id == organization_id)
        ).scalar_one_or_none()
        return dict((org.settings_json or {}).get("web_search") or {}) if org else {}

    @staticmethod
    def _domain_allowed(url: str, allowed: list[str], blocked: list[str]) -> bool:
        host = (urlparse(url).hostname or "").lower()
        if not host:
            return False
        for blk in blocked:
            b = blk.strip().lower()
            if b and (host == b or host.endswith(f".{b}")):
                return False
        if allowed:
            return any(
                host == a.strip().lower() or host.endswith(f".{a.strip().lower()}")
                for a in allowed
                if a.strip()
            )
        return True

    async def _search_duckduckgo(self, query: str, max_results: int) -> list[WebSearchHit]:
        hits: list[WebSearchHit] = []
        headers = {"User-Agent": "CUBE-Enterprise-Search/1.0"}
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            try:
                html_resp = await client.get(
                    "https://html.duckduckgo.com/html/",
                    params={"q": query},
                    headers=headers,
                )
                if html_resp.status_code == 200 and html_resp.text:
                    anchors = _ANCHOR_RE.findall(html_resp.text)
                    snippets = _SNIPPET_RE.findall(html_resp.text)
                    for idx, (href, raw_title) in enumerate(anchors[: max_results * 2]):
                        title = html.unescape(_TAG_RE.sub("", raw_title)).strip()
                        raw_snip = ""
                        if idx < len(snippets):
                            raw_snip = snippets[idx][0] or snippets[idx][1]
                        snippet = html.unescape(_TAG_RE.sub("", raw_snip)).strip()
                        if href.startswith(("http://", "https://")) and title:
                            hits.append(
                                WebSearchHit(
                                    title=title[:180],
                                    url=href,
                                    snippet=snippet[:400] or title,
                                )
                            )
                        if len(hits) >= max_results:
                            return hits
            except Exception:
                pass

            try:
                ia_resp = await client.get(
                    "https://api.duckduckgo.com/",
                    params={"q": query, "format": "json", "no_html": "1"},
                    headers=headers,
                )
                if ia_resp.status_code == 200:
                    payload = ia_resp.json()
                    abstract = str(payload.get("AbstractText") or "").strip()
                    abstract_url = str(payload.get("AbstractURL") or "").strip()
                    heading = str(payload.get("Heading") or query).strip()
                    if abstract and abstract_url:
                        hits.append(
                            WebSearchHit(title=heading, url=abstract_url, snippet=abstract[:400])
                        )
                    for topic in payload.get("RelatedTopics") or []:
                        if isinstance(topic, dict) and topic.get("Text") and topic.get("FirstURL"):
                            hits.append(
                                WebSearchHit(
                                    title=str(topic["Text"])[:100],
                                    url=str(topic["FirstURL"]),
                                    snippet=str(topic["Text"])[:400],
                                )
                            )
                        if len(hits) >= max_results:
                            break
            except Exception:
                pass
        return hits[:max_results]

    async def _search_tavily(
        self, query: str, api_key: str, max_results: int
    ) -> list[WebSearchHit]:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.tavily.com/search",
                json={"api_key": api_key, "query": query, "max_results": max_results},
            )
            resp.raise_for_status()
            rows = resp.json().get("results") or []
        return [
            WebSearchHit(
                title=str(r.get("title") or r.get("url") or "Web Result")[:180],
                url=str(r.get("url") or ""),
                snippet=str(r.get("content") or "")[:400],
            )
            for r in rows[:max_results]
            if r.get("url")
        ]

    async def _search_serper(
        self, query: str, api_key: str, max_results: int
    ) -> list[WebSearchHit]:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://google.serper.dev/search",
                headers={"X-API-KEY": api_key},
                json={"q": query, "num": max_results},
            )
            resp.raise_for_status()
            rows = resp.json().get("organic") or []
        return [
            WebSearchHit(
                title=str(r.get("title") or "Web Result")[:180],
                url=str(r.get("link") or ""),
                snippet=str(r.get("snippet") or "")[:400],
            )
            for r in rows[:max_results]
            if r.get("link")
        ]

    async def _search_brave(self, query: str, api_key: str, max_results: int) -> list[WebSearchHit]:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.get(
                "https://api.search.brave.com/res/v1/web/search",
                headers={"X-Subscription-Token": api_key, "Accept": "application/json"},
                params={"q": query, "count": max_results},
            )
            resp.raise_for_status()
            rows = (resp.json().get("web") or {}).get("results") or []
        return [
            WebSearchHit(
                title=str(r.get("title") or "Web Result")[:180],
                url=str(r.get("url") or ""),
                snippet=str(r.get("description") or "")[:400],
            )
            for r in rows[:max_results]
            if r.get("url")
        ]

    async def search(
        self,
        *,
        organization_id: UUID,
        query: str,
        max_results: int = 5,
    ) -> list[WebSearchHit]:
        """Run web search using active provider (or zero-key DuckDuckGo when invoked from UI)."""
        raw = self._get_raw_config(organization_id)
        provider = str(raw.get("active_provider") or "duckduckgo").lower()
        if provider == "none":
            provider = "duckduckgo"

        hits: list[WebSearchHit] = []
        try:
            if provider == "tavily":
                key = decrypt_secret(raw.get("encrypted_tavily_api_key"))
                hits = (
                    await self._search_tavily(query, key, max_results)
                    if key
                    else await self._search_duckduckgo(query, max_results)
                )
            elif provider == "serper":
                key = decrypt_secret(raw.get("encrypted_serper_api_key"))
                hits = (
                    await self._search_serper(query, key, max_results)
                    if key
                    else await self._search_duckduckgo(query, max_results)
                )
            elif provider == "brave":
                key = decrypt_secret(raw.get("encrypted_brave_api_key"))
                hits = (
                    await self._search_brave(query, key, max_results)
                    if key
                    else await self._search_duckduckgo(query, max_results)
                )
            else:
                hits = await self._search_duckduckgo(query, max_results)
        except Exception:
            hits = await self._search_duckduckgo(query, max_results)

        allowed = list(raw.get("allowed_domains") or [])
        blocked = list(raw.get("blocked_domains") or [])
        return [h for h in hits if self._domain_allowed(h.url, allowed, blocked)][:max_results]

    @staticmethod
    def to_context_and_citations(
        *,
        organization_id: UUID,
        hits: list[WebSearchHit],
    ) -> tuple[str, list[ChatCitation]]:
        """Format web hits into [Web Source N] prompt context and ChatCitation cards."""
        lines: list[str] = []
        citations: list[ChatCitation] = []
        for idx, hit in enumerate(hits, start=1):
            lines.append(f"[Web Source {idx}] {hit.title} ({hit.url})\n{hit.snippet}")
            citations.append(
                ChatCitation(
                    document_id=organization_id,
                    knowledge_base_id=organization_id,
                    chunk_index=idx - 1,
                    score=1.0,
                    snippet=hit.snippet or hit.title,
                    document_title=hit.title,
                    content_type="text/html",
                    source_type="web",
                    source_url=hit.url,
                )
            )
        return "\n\n".join(lines), citations
