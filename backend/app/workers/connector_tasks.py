"""Celery tasks and periodic Beat scheduler for external data-source synchronization."""

import asyncio
import logging
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from app.core.exceptions import ExternalServiceException
from app.db.repositories.connector import ConnectorConfigRepository
from app.db.session import SessionLocal
from app.services.connectors import (
    ConnectorManagementService,
    ConnectorSyncService,
    build_default_connector_registry,
)
from app.services.documents.service import DocumentService
from app.services.documents.storage import MinIOStorageService
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    name="app.workers.connector_tasks.run_connector_sync_task",
    autoretry_for=(ExternalServiceException,),
    retry_backoff=True,
    max_retries=3,
)
def run_connector_sync_task(
    self: Any,
    organization_id: str,
    connector_config_id: str,
    trigger_type: str = "scheduled",
) -> dict[str, Any]:
    """Execute one saved connector sync and feed updated files into MinIO + Celery ingestion."""
    logger.info(
        "Starting run_connector_sync_task id=%s org=%s config=%s trigger=%s",
        self.request.id,
        organization_id,
        connector_config_id,
        trigger_type,
    )
    db = SessionLocal()
    try:
        registry = build_default_connector_registry()
        doc_service = DocumentService(db=db, storage=MinIOStorageService())
        sync_service = ConnectorSyncService(registry=registry, document_service=doc_service)
        mgmt_service = ConnectorManagementService(
            db=db, registry=registry, sync_service=sync_service
        )

        run_summary = asyncio.run(
            mgmt_service.execute_saved_sync(
                organization_id=UUID(organization_id),
                config_id=UUID(connector_config_id),
                trigger_type=trigger_type,
            )
        )
        return {
            "status": run_summary.status,
            "run_id": str(run_summary.id),
            "items_fetched": run_summary.items_fetched,
            "items_synced": run_summary.items_synced,
            "items_skipped": run_summary.items_skipped,
        }
    finally:
        db.close()


@celery_app.task(
    name="app.workers.connector_tasks.dispatch_due_connector_syncs_task",
)
def dispatch_due_connector_syncs_task() -> dict[str, Any]:
    """Periodic Celery Beat dispatcher queuing due scheduled connector syncs."""
    db = SessionLocal()
    try:
        repo = ConnectorConfigRepository(db)
        now = datetime.now(UTC)
        due_configs = repo.list_due_scheduled(now_utc=now, limit=50)
        queued = 0
        for cfg in due_configs:
            # Mark running before enqueueing so overlapping Beat ticks cannot double-dispatch
            cfg.last_sync_status = "running"
            db.flush()
            run_connector_sync_task.delay(
                str(cfg.organization_id),
                str(cfg.id),
                trigger_type="scheduled",
            )
            queued += 1
        db.commit()
        if queued > 0:
            logger.info("Dispatched %s scheduled connector sync task(s).", queued)
        return {"queued": queued, "checked_at": now.isoformat()}
    finally:
        db.close()
