"""Slack workspace connector syncing channel conversations & threads via Slack Web API."""

from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from app.core.exceptions import BadRequestException, ExternalServiceException
from app.services.connectors.base import ExternalConnectorInterface, SyncedResource


class SlackConnector(ExternalConnectorInterface):
    """Fetches Slack channel messages and thread replies into Markdown transcripts."""

    connector_type = "slack"
    display_name = "Slack Channels"
    description = "Sync public/private Slack channel history and threads using a Bot token."

    def __init__(
        self,
        api_base_url: str = "https://slack.com/api",
        timeout_seconds: float = 20.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api_base_url = api_base_url.rstrip("/")
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def validate_config(self, config: dict[str, Any]) -> None:
        token = str(config.get("token", "")).strip()
        if not token:
            raise BadRequestException("SlackConnector requires a Slack Bot 'token'.")

    @staticmethod
    def _ensure_slack_ok(payload: dict[str, Any], action: str) -> None:
        if not payload.get("ok"):
            err = str(payload.get("error", "unknown_error"))
            raise ExternalServiceException(
                f"Slack API '{action}' failed: {err}.",
                details=err,
            )

    @staticmethod
    def _format_ts(ts: str) -> str:
        try:
            epoch = float(ts.split(".", 1)[0])
            return datetime.fromtimestamp(epoch, tz=UTC).strftime("%Y-%m-%d %H:%M UTC")
        except (ValueError, IndexError):
            return ts

    async def _resolve_channels(
        self, client: httpx.AsyncClient, headers: dict[str, str], config: dict[str, Any]
    ) -> list[dict[str, str]]:
        raw_ids = config.get("channel_ids") or []
        requested_ids = {str(cid).strip() for cid in raw_ids if str(cid).strip()}

        resp = await client.get(
            f"{self._api_base_url}/conversations.list",
            params={"types": "public_channel,private_channel", "limit": 200},
            headers=headers,
        )
        resp.raise_for_status()
        payload = resp.json()
        self._ensure_slack_ok(payload, "conversations.list")

        channels: list[dict[str, str]] = []
        for ch in payload.get("channels", []):
            cid = str(ch.get("id", "")).strip()
            if not cid:
                continue
            if requested_ids and cid not in requested_ids:
                continue
            channels.append({"id": cid, "name": str(ch.get("name", cid))})
        return channels

    async def fetch_resources(self, config: dict[str, Any]) -> list[SyncedResource]:
        self.validate_config(config)
        token = str(config.get("token", "")).strip()
        lookback_days = max(1, min(int(config.get("lookback_days", 30)), 365))
        max_messages = min(int(config.get("max_messages", 100)), 500)
        oldest_ts = (datetime.now(UTC) - timedelta(days=lookback_days)).timestamp()

        headers = {"Authorization": f"Bearer {token}"}
        try:
            async with httpx.AsyncClient(
                timeout=self._timeout_seconds, transport=self._transport
            ) as client:
                channels = await self._resolve_channels(client, headers, config)
                resources: list[SyncedResource] = []

                for ch in channels:
                    hist_resp = await client.get(
                        f"{self._api_base_url}/conversations.history",
                        params={
                            "channel": ch["id"],
                            "oldest": str(oldest_ts),
                            "limit": max_messages,
                        },
                        headers=headers,
                    )
                    hist_resp.raise_for_status()
                    hist_payload = hist_resp.json()
                    self._ensure_slack_ok(hist_payload, "conversations.history")

                    messages = list(reversed(hist_payload.get("messages", [])))
                    if not messages:
                        continue

                    lines = [f"# Slack Channel: #{ch['name']}\n"]
                    for msg in messages:
                        text = str(msg.get("text", "")).strip()
                        if not text:
                            continue
                        user = str(msg.get("user") or msg.get("bot_id") or "system")
                        ts_label = self._format_ts(str(msg.get("ts", "")))
                        lines.append(f"- **[{ts_label}] {user}**: {text}")

                        if int(msg.get("reply_count", 0) or 0) > 0 and msg.get("ts"):
                            rep_resp = await client.get(
                                f"{self._api_base_url}/conversations.replies",
                                params={"channel": ch["id"], "ts": str(msg["ts"]), "limit": 50},
                                headers=headers,
                            )
                            rep_resp.raise_for_status()
                            rep_payload = rep_resp.json()
                            if rep_payload.get("ok"):
                                for reply in rep_payload.get("messages", [])[1:]:
                                    rep_text = str(reply.get("text", "")).strip()
                                    if rep_text:
                                        rep_user = str(reply.get("user") or "user")
                                        lines.append(f"  - *{rep_user}*: {rep_text}")

                    transcript = "\n".join(lines).strip()
                    if len(lines) <= 1:
                        continue

                    resources.append(
                        SyncedResource(
                            filename=f"slack-{ch['name']}.md",
                            title=f"Slack #{ch['name']}",
                            content_bytes=transcript.encode("utf-8"),
                            content_type="text/markdown",
                            source_url=f"slack://channel?id={ch['id']}",
                            external_id=f"slack:{ch['id']}",
                            metadata={
                                "connector": self.connector_type,
                                "channel_id": ch["id"],
                                "channel_name": ch["name"],
                                "message_count": len(messages),
                            },
                        )
                    )
                return resources
        except httpx.HTTPError as exc:
            raise ExternalServiceException(
                "Slack connector request failed.",
                details=type(exc).__name__,
            ) from exc
