"""Service managing saved external connector configs, encryption, and scheduled sync runs."""

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.context import TenantContext
from app.core.crypto import decrypt_credentials, encrypt_credentials
from app.core.exceptions import ConflictException, ForbiddenException, NotFoundException
from app.db.models import ConnectorConfig, ConnectorSyncRun, Document, KnowledgeBase
from app.db.repositories.connector import ConnectorConfigRepository, ConnectorSyncRunRepository
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.connectors import (
    ConnectorConfigCreateRequest,
    ConnectorConfigResponse,
    ConnectorConfigUpdateRequest,
    ConnectorSyncRunResponse,
    IndexingActivityItem,
    IndexingConnectorRowResponse,
    IndexingOverviewResponse,
    IndexingThroughputBin,
)
from app.services.connectors.base import ConnectorRegistry
from app.services.connectors.sync_service import ConnectorSyncService
from app.services.rag.vector_store import verify_kb_scope

_SECRET_KEYS = frozenset(
    {"token", "access_token", "refresh_token", "client_secret", "api_key", "bot_token"}
)


def _split_public_and_secret_fields(
    config: dict[str, Any],
    credentials: dict[str, Any],
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Separate secret credential fields from non-secret config to prevent plaintext leaks."""
    public_cfg: dict[str, Any] = {}
    merged_secrets: dict[str, Any] = dict(credentials)

    for key, value in config.items():
        if key in _SECRET_KEYS and value:
            merged_secrets[key] = value
        else:
            public_cfg[key] = value

    clean_secrets = {k: v for k, v in merged_secrets.items() if v is not None and v != ""}
    return public_cfg, clean_secrets


class ConnectorManagementService:
    """Manages saved connector integrations, encrypted credentials, and sync audit runs."""

    def __init__(
        self,
        db: Session,
        registry: ConnectorRegistry,
        sync_service: ConnectorSyncService,
        settings: Settings | None = None,
    ) -> None:
        self._db = db
        self._registry = registry
        self._sync_service = sync_service
        self._settings = settings or get_settings()
        self._configs = ConnectorConfigRepository(db)
        self._runs = ConnectorSyncRunRepository(db)

    @staticmethod
    def _to_config_response(row: ConnectorConfig) -> ConnectorConfigResponse:
        return ConnectorConfigResponse(
            id=row.id,
            organization_id=row.organization_id,
            knowledge_base_id=row.knowledge_base_id,
            connector_type=row.connector_type,
            name=row.name,
            config=dict(row.config_json or {}),
            has_credentials=bool(row.credentials_encrypted),
            sync_interval_minutes=row.sync_interval_minutes,
            is_enabled=row.is_enabled,
            last_sync_at=row.last_sync_at,
            next_sync_at=row.next_sync_at,
            last_sync_status=row.last_sync_status,
            last_error=row.last_error,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    @staticmethod
    def _to_run_response(run: ConnectorSyncRun) -> ConnectorSyncRunResponse:
        return ConnectorSyncRunResponse(
            id=run.id,
            connector_config_id=run.connector_config_id,
            trigger_type=run.trigger_type,
            status=run.status,
            items_fetched=run.items_fetched,
            items_synced=run.items_synced,
            items_skipped=run.items_skipped,
            error_message=run.error_message,
            started_at=run.started_at,
            completed_at=run.completed_at,
        )

    def _validate_target_kb(self, tenant: TenantContext, knowledge_base_id: UUID) -> None:
        valid = verify_kb_scope(self._db, tenant.organization_id, [knowledge_base_id])
        if not valid:
            raise NotFoundException("Knowledge base not found within organization scope.")
        if (
            tenant.allowed_knowledge_base_ids is not None
            and knowledge_base_id not in tenant.allowed_knowledge_base_ids
        ):
            raise ForbiddenException(
                "You do not have permission to configure connectors for this knowledge base."
            )

    @staticmethod
    def _compute_next_sync(
        is_enabled: bool, interval_minutes: int | None, base_time: datetime
    ) -> datetime | None:
        if not is_enabled or interval_minutes is None:
            return None
        return base_time + timedelta(minutes=interval_minutes)

    def create_config(
        self, tenant: TenantContext, payload: ConnectorConfigCreateRequest
    ) -> ConnectorConfigResponse:
        """Validate, encrypt secrets, and persist a reusable connector configuration."""
        self._validate_target_kb(tenant, payload.knowledge_base_id)
        connector = self._registry.get(payload.connector_type)

        clean_name = payload.name.strip()
        if self._configs.get_by_name(tenant.organization_id, clean_name) is not None:
            raise ConflictException(
                f"Connector '{clean_name}' already exists in this organization."
            )

        public_cfg, secret_cfg = _split_public_and_secret_fields(
            payload.config, payload.credentials
        )
        connector.validate_config({**public_cfg, **secret_cfg})

        now = datetime.now(UTC)
        encrypted_blob = encrypt_credentials(secret_cfg, secret_key=self._settings.SECRET_KEY)
        row = ConnectorConfig(
            organization_id=tenant.organization_id,
            knowledge_base_id=payload.knowledge_base_id,
            connector_type=payload.connector_type,
            name=clean_name,
            config_json=public_cfg,
            credentials_encrypted=encrypted_blob,
            sync_interval_minutes=payload.sync_interval_minutes,
            is_enabled=payload.is_enabled,
            next_sync_at=self._compute_next_sync(
                payload.is_enabled, payload.sync_interval_minutes, now
            ),
            last_sync_status="idle",
            created_by_user_id=tenant.user_id,
        )
        self._configs.create(row)
        self._db.commit()
        self._db.refresh(row)
        return self._to_config_response(row)

    def list_configs(
        self,
        tenant: TenantContext,
        pagination: PaginationParams,
        knowledge_base_id: UUID | None = None,
    ) -> PaginatedResponse[ConnectorConfigResponse]:
        """List saved connectors strictly scoped to the caller's organization."""
        rows, total = self._configs.list_paginated(
            organization_id=tenant.organization_id,
            knowledge_base_id=knowledge_base_id,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[self._to_config_response(row) for row in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def get_config(self, tenant: TenantContext, config_id: UUID) -> ConnectorConfigResponse:
        """Fetch one saved connector configuration within organization scope."""
        row = self._configs.get_by_id(tenant.organization_id, config_id)
        if row is None:
            raise NotFoundException("Connector configuration not found.")
        return self._to_config_response(row)

    def update_config(
        self,
        tenant: TenantContext,
        config_id: UUID,
        payload: ConnectorConfigUpdateRequest,
    ) -> ConnectorConfigResponse:
        """Update config, encrypted credentials, or sync schedule for a saved connector."""
        row = self._configs.get_by_id(tenant.organization_id, config_id)
        if row is None:
            raise NotFoundException("Connector configuration not found.")

        connector = self._registry.get(row.connector_type)

        if payload.name is not None:
            clean_name = payload.name.strip()
            existing = self._configs.get_by_name(tenant.organization_id, clean_name)
            if existing is not None and existing.id != row.id:
                raise ConflictException(
                    f"Connector '{clean_name}' already exists in this organization."
                )
            row.name = clean_name

        current_public = dict(row.config_json or {})
        current_secrets = decrypt_credentials(
            row.credentials_encrypted, secret_key=self._settings.SECRET_KEY
        )

        if payload.config is not None or payload.credentials is not None:
            incoming_public = payload.config if payload.config is not None else current_public
            incoming_secrets = (
                payload.credentials if payload.credentials is not None else current_secrets
            )
            new_public, new_secrets = _split_public_and_secret_fields(
                incoming_public, incoming_secrets
            )
            # Keep previously stored secrets unless explicitly replaced when only config changed
            if payload.credentials is None:
                merged_secrets = {**current_secrets, **new_secrets}
            else:
                merged_secrets = new_secrets

            connector.validate_config({**new_public, **merged_secrets})
            row.config_json = new_public
            row.credentials_encrypted = encrypt_credentials(
                merged_secrets, secret_key=self._settings.SECRET_KEY
            )

        if payload.is_enabled is not None:
            row.is_enabled = payload.is_enabled

        if payload.clear_schedule:
            row.sync_interval_minutes = None
            row.next_sync_at = None
        elif payload.sync_interval_minutes is not None:
            row.sync_interval_minutes = payload.sync_interval_minutes
            row.next_sync_at = self._compute_next_sync(
                row.is_enabled, payload.sync_interval_minutes, datetime.now(UTC)
            )
        elif payload.is_enabled is not None:
            row.next_sync_at = self._compute_next_sync(
                row.is_enabled, row.sync_interval_minutes, datetime.now(UTC)
            )

        self._db.commit()
        self._db.refresh(row)
        return self._to_config_response(row)

    def delete_config(self, tenant: TenantContext, config_id: UUID) -> None:
        """Delete a saved connector configuration and its sync history."""
        row = self._configs.get_by_id(tenant.organization_id, config_id)
        if row is None:
            raise NotFoundException("Connector configuration not found.")
        self._db.delete(row)
        self._db.commit()

    def list_sync_runs(
        self,
        tenant: TenantContext,
        config_id: UUID,
        pagination: PaginationParams,
    ) -> PaginatedResponse[ConnectorSyncRunResponse]:
        """List recent sync runs for an organization-scoped connector configuration."""
        if self._configs.get_by_id(tenant.organization_id, config_id) is None:
            raise NotFoundException("Connector configuration not found.")
        rows, total = self._runs.list_by_config(
            organization_id=tenant.organization_id,
            connector_config_id=config_id,
            limit=pagination.limit,
            offset=pagination.offset,
        )
        return PaginatedResponse(
            items=[self._to_run_response(run) for run in rows],
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    async def execute_saved_sync(
        self,
        organization_id: UUID,
        config_id: UUID,
        trigger_type: str = "manual",
        tenant: TenantContext | None = None,
    ) -> ConnectorSyncRunResponse:
        """Execute a saved sync, record ConnectorSyncRun, and update schedule timestamps."""
        row = self._configs.get_by_id(organization_id, config_id)
        if row is None:
            raise NotFoundException("Connector configuration not found.")

        effective_tenant = tenant or TenantContext(
            user_id=row.created_by_user_id or organization_id,
            organization_id=organization_id,
            role="system_sync",
            allowed_knowledge_base_ids=None,
        )

        started_at = datetime.now(UTC)
        row.last_sync_status = "running"
        row.last_error = None
        run = ConnectorSyncRun(
            organization_id=organization_id,
            connector_config_id=row.id,
            trigger_type=trigger_type,
            status="running",
            items_fetched=0,
            items_synced=0,
            items_skipped=0,
            started_at=started_at,
        )
        self._runs.create(run)
        self._db.commit()

        try:
            secrets = decrypt_credentials(
                row.credentials_encrypted, secret_key=self._settings.SECRET_KEY
            )
            merged_cfg = {**dict(row.config_json or {}), **secrets}
            stats = await self._sync_service.sync_to_knowledge_base_with_stats(
                tenant=effective_tenant,
                knowledge_base_id=row.knowledge_base_id,
                connector_type=row.connector_type,
                config=merged_cfg,
            )

            completed_at = datetime.now(UTC)
            run.status = "succeeded"
            run.items_fetched = stats.items_fetched
            run.items_synced = stats.items_synced
            run.items_skipped = stats.items_skipped
            run.completed_at = completed_at

            row.last_sync_at = completed_at
            row.last_sync_status = "succeeded"
            row.last_error = None
            row.next_sync_at = self._compute_next_sync(
                row.is_enabled, row.sync_interval_minutes, completed_at
            )
            self._db.commit()
            self._db.refresh(run)
            return self._to_run_response(run)
        except Exception as exc:
            self._db.rollback()
            failed_at = datetime.now(UTC)
            persisted_row = self._configs.get_by_id(organization_id, config_id)
            persisted_run = self._runs.get_by_id(organization_id, run.id)
            if persisted_run is not None:
                persisted_run.status = "failed"
                persisted_run.error_message = str(exc)
                persisted_run.completed_at = failed_at
            if persisted_row is not None:
                persisted_row.last_sync_at = failed_at
                persisted_row.last_sync_status = "failed"
                persisted_row.last_error = str(exc)
                persisted_row.next_sync_at = self._compute_next_sync(
                    persisted_row.is_enabled, persisted_row.sync_interval_minutes, failed_at
                )
            self._db.commit()
            raise

    def get_indexing_overview(
        self,
        tenant: TenantContext,
        window: str = "24h",
    ) -> IndexingOverviewResponse:
        """Compute fleet-wide indexing status, doc counts, runs, and throughput chart bins."""
        norm_window = window if window in ("1h", "24h", "7d") else "24h"
        org_id = tenant.organization_id

        configs = list(
            self._db.execute(
                select(ConnectorConfig)
                .where(ConnectorConfig.organization_id == org_id)
                .order_by(ConnectorConfig.updated_at.desc())
            )
            .scalars()
            .all()
        )
        if tenant.allowed_knowledge_base_ids is not None:
            allowed = set(tenant.allowed_knowledge_base_ids)
            configs = [c for c in configs if c.knowledge_base_id in allowed]

        kb_rows = self._db.execute(
            select(KnowledgeBase.id, KnowledgeBase.name).where(
                KnowledgeBase.organization_id == org_id
            )
        ).all()
        kb_names = {kb_id: name for kb_id, name in kb_rows}

        doc_filters = [Document.organization_id == org_id]
        if tenant.allowed_knowledge_base_ids is not None:
            doc_filters.append(Document.knowledge_base_id.in_(tenant.allowed_knowledge_base_ids))
        doc_stats = self._db.execute(
            select(Document.knowledge_base_id, Document.status, func.count(Document.id))
            .where(*doc_filters)
            .group_by(Document.knowledge_base_id, Document.status)
        ).all()

        docs_by_kb: dict[UUID, dict[str, int]] = {}
        total_indexed = 0
        total_pending = 0
        total_failed = 0
        for kb_id, doc_status, cnt in doc_stats:
            bucket = docs_by_kb.setdefault(kb_id, {})
            bucket[doc_status] = int(cnt)
            if doc_status == "indexed":
                total_indexed += int(cnt)
            elif doc_status in ("pending", "processing"):
                total_pending += int(cnt)
            elif doc_status == "failed":
                total_failed += int(cnt)

        cfg_ids = [c.id for c in configs]
        runs = (
            list(
                self._db.execute(
                    select(ConnectorSyncRun)
                    .where(
                        ConnectorSyncRun.organization_id == org_id,
                        ConnectorSyncRun.connector_config_id.in_(cfg_ids),
                    )
                    .order_by(ConnectorSyncRun.started_at.desc())
                    .limit(200)
                )
                .scalars()
                .all()
            )
            if cfg_ids
            else []
        )

        runs_by_cfg: dict[UUID, list[ConnectorSyncRun]] = {}
        for r in runs:
            runs_by_cfg.setdefault(r.connector_config_id, []).append(r)

        cfg_map = {c.id: c for c in configs}
        active_count = 0
        paused_count = 0
        failing_count = 0
        running_count = 0

        connector_rows: list[IndexingConnectorRowResponse] = []
        for c in configs:
            cfg_runs = runs_by_cfg.get(c.id, [])
            if not c.is_enabled:
                paused_count += 1
            else:
                active_count += 1
            if c.last_sync_status == "failed":
                failing_count += 1
            elif c.last_sync_status == "running" or (cfg_runs and cfg_runs[0].status == "running"):
                running_count += 1

            kb_counts = docs_by_kb.get(c.knowledge_base_id, {})
            kb_indexed = kb_counts.get("indexed", 0)
            kb_pending = kb_counts.get("pending", 0) + kb_counts.get("processing", 0)
            kb_failed = kb_counts.get("failed", 0)
            kb_total = sum(kb_counts.values())

            serialized_runs = [self._to_run_response(r) for r in cfg_runs[:5]]
            connector_rows.append(
                IndexingConnectorRowResponse(
                    config=self._to_config_response(c),
                    knowledge_base_name=kb_names.get(c.knowledge_base_id),
                    docs_count=kb_total,
                    indexed_docs_count=kb_indexed,
                    pending_docs_count=kb_pending,
                    failed_docs_count=kb_failed,
                    latest_run=serialized_runs[0] if serialized_runs else None,
                    recent_runs=serialized_runs,
                )
            )

        now = datetime.now(UTC)
        bin_count = 12 if norm_window == "1h" else (12 if norm_window == "24h" else 7)
        step = (
            timedelta(minutes=5)
            if norm_window == "1h"
            else (timedelta(hours=2) if norm_window == "24h" else timedelta(days=1))
        )
        start_at = now - step * bin_count
        bins_data: list[dict[str, object]] = []
        for idx in range(bin_count):
            bin_start = start_at + step * idx
            if norm_window == "1h":
                label = bin_start.strftime("%H:%M")
            elif norm_window == "24h":
                label = bin_start.strftime("%H:00")
            else:
                label = bin_start.strftime("%b %d")
            bins_data.append(
                {"label": label, "docs_synced": 0, "docs_skipped": 0, "failed_runs": 0}
            )

        for r in runs:
            started = r.started_at
            if started.tzinfo is None:
                started = started.replace(tzinfo=UTC)
            if started < start_at:
                continue
            bucket_idx = int((started - start_at).total_seconds() // step.total_seconds())
            bucket_idx = max(0, min(bin_count - 1, bucket_idx))
            b = bins_data[bucket_idx]
            b["docs_synced"] = int(b["docs_synced"]) + int(r.items_synced or 0)
            b["docs_skipped"] = int(b["docs_skipped"]) + int(r.items_skipped or 0)
            if r.status == "failed":
                b["failed_runs"] = int(b["failed_runs"]) + 1

        activity = [
            IndexingActivityItem(
                run_id=r.id,
                connector_config_id=r.connector_config_id,
                connector_name=cfg_map[r.connector_config_id].name,
                connector_type=cfg_map[r.connector_config_id].connector_type,
                trigger_type=r.trigger_type,
                status=r.status,
                items_synced=r.items_synced,
                items_skipped=r.items_skipped,
                error_message=r.error_message,
                started_at=r.started_at,
                completed_at=r.completed_at,
            )
            for r in runs[:20]
            if r.connector_config_id in cfg_map
        ]

        return IndexingOverviewResponse(
            window=norm_window,  # type: ignore[arg-type]
            active_connectors=active_count,
            paused_connectors=paused_count,
            failing_connectors=failing_count,
            running_connectors=running_count,
            total_docs_indexed=total_indexed,
            pending_docs_count=total_pending,
            failed_docs_count=total_failed,
            throughput_bins=[IndexingThroughputBin(**b) for b in bins_data],
            connectors=connector_rows,
            recent_activity=activity,
        )
