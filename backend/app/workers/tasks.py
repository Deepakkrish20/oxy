"""Starter background tasks for worker verification and future document pipelines."""

import logging
from datetime import UTC, datetime
from typing import Any

from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    name="app.workers.tasks.verify_worker_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=3,
)
def verify_worker_task(self: Any, payload: str = "ping") -> dict[str, Any]:
    """Minimal verification task proving Redis broker -> Celery worker execution."""
    logger.info("Executing verify_worker_task id=%s payload=%s", self.request.id, payload)
    return {
        "status": "completed",
        "task_id": str(self.request.id),
        "echo": payload,
        "executed_at": datetime.now(UTC).isoformat(),
    }
