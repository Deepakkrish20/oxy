"""Celery periodic dispatcher and runner for ScheduledAutomations."""

import asyncio
import logging
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select

from app.core.config import get_settings
from app.core.context import TenantContext
from app.db.models import ScheduledAutomation
from app.db.session import SessionLocal
from app.services.automations.service import AutomationService
from app.services.chat.service import ChatService
from app.services.embeddings.service import EmbeddingService
from app.services.llm.gateway import LLMGateway
from app.services.rag.orchestrator import RAGOrchestrator, RetrievalService
from app.services.rag.vector_store import PgVectorSearchService
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


async def _run_automation_async(org_id: str, automation_id: str, user_id: str | None) -> str:
    settings = get_settings()
    with SessionLocal() as db:
        embedding_service = EmbeddingService(settings=settings)
        vector_search = PgVectorSearchService(
            db=db,
            dimensions=settings.EMBEDDING_DIMENSIONS,
            expected_model=embedding_service.active_model_name
            if settings.EMBEDDING_PROVIDER != "none"
            else None,
        )
        retrieval = RetrievalService(
            embedding_service=embedding_service, vector_search=vector_search
        )
        rag = RAGOrchestrator(
            retrieval_service=retrieval,
            llm_gateway=LLMGateway(settings=settings),
        )
        chat_svc = ChatService(db=db, rag_orchestrator=rag, settings=settings)
        tenant = TenantContext(
            user_id=UUID(user_id) if user_id else UUID(org_id),
            organization_id=UUID(org_id),
            role_name="admin",
            allowed_knowledge_base_ids=None,
        )
        res = await AutomationService(db).run_now(tenant, UUID(automation_id), chat_svc)
        return res.last_status or "completed"


@celery_app.task(name="app.workers.automation_tasks.run_scheduled_automation_task")
def run_scheduled_automation_task(
    organization_id: str, automation_id: str, user_id: str | None = None
) -> dict[str, str]:
    """Execute one ScheduledAutomation in a worker process."""
    status = asyncio.run(_run_automation_async(organization_id, automation_id, user_id))
    return {"automation_id": automation_id, "status": status}


@celery_app.task(name="app.workers.automation_tasks.dispatch_due_automations_task")
def dispatch_due_automations_task() -> dict[str, object]:
    """Periodic beat task enqueuing due scheduled automations."""
    now = datetime.now(UTC)
    queued = 0
    with SessionLocal() as db:
        due_rows = list(
            db.execute(
                select(ScheduledAutomation).where(
                    ScheduledAutomation.is_enabled.is_(True),
                    ScheduledAutomation.next_run_at.is_not(None),
                    ScheduledAutomation.next_run_at <= now,
                )
            )
            .scalars()
            .all()
        )
        for row in due_rows:
            run_scheduled_automation_task.delay(
                str(row.organization_id),
                str(row.id),
                str(row.created_by_user_id) if row.created_by_user_id else None,
            )
            queued += 1
    return {"queued": queued, "checked_at": now.isoformat()}
