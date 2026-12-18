"""Celery application instance, retry defaults, task discovery, and failure signals."""

import logging
from typing import Any

from celery import Celery
from celery.signals import task_failure

from app.core.config import get_settings
from app.core.logging import configure_logging

settings = get_settings()
configure_logging(settings.LOG_LEVEL)
logger = logging.getLogger(__name__)

celery_app = Celery(
    "enterprise_ai_worker",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.workers.tasks", "app.workers.document_tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_default_retry_delay=30,
    task_default_queue="default",
    task_routes={
        "app.workers.tasks.verify_worker_task": {"queue": "default"},
        "app.workers.document_tasks.*": {"queue": "default"},
    },
)

celery_app.autodiscover_tasks(["app.workers"])


@task_failure.connect
def log_task_failure(
    sender: Any = None,
    task_id: str | None = None,
    exception: BaseException | None = None,
    **_kwargs: Any,
) -> None:
    """Emit structured log entries when any background task fails."""
    task_name = getattr(sender, "name", "unknown")
    logger.error(
        "Celery task failed: task=%s task_id=%s error=%s",
        task_name,
        task_id,
        str(exception),
    )
