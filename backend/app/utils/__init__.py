"""Shared backend utility helpers."""

from typing import Any

import redis

from app.core.config import get_settings


def check_redis_health() -> dict[str, Any]:
    """Verify Redis connectivity via PING without holding persistent state."""
    settings = get_settings()
    try:
        client = redis.Redis.from_url(
            settings.REDIS_URL,
            socket_connect_timeout=1,
            socket_timeout=1,
        )
        pong = client.ping()
        client.close()
        return {"status": "healthy" if pong else "unhealthy"}
    except Exception as exc:
        return {"status": "unhealthy", "error": str(exc)}
