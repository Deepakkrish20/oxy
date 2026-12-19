"""Service managing tenant-scoped Scheduled Automations and live briefing execution."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import ConflictException, NotFoundException
from app.db.models import Agent, ScheduledAutomation
from app.schemas.automations import (
    AutomationCreateRequest,
    AutomationSummary,
    AutomationUpdateRequest,
)
from app.schemas.chat import ChatQueryRequest
from app.services.chat.service import ChatService
from app.services.rag.vector_store import verify_kb_scope


class AutomationService:
    """Manages scheduled recurring prompts, digests, and on-demand executions."""

    def __init__(self, db: Session) -> None:
        self._db = db

    @staticmethod
    def _parse_uuids(raw_values: list[str] | None) -> list[UUID]:
        parsed: list[UUID] = []
        for val in raw_values or []:
            try:
                parsed.append(UUID(str(val)))
            except ValueError:
                continue
        return parsed

    @staticmethod
    def _to_summary(row: ScheduledAutomation) -> AutomationSummary:
        return AutomationSummary(
            id=row.id,
            name=row.name,
            prompt=row.prompt,
            agent_id=row.agent_id,
            knowledge_base_ids=AutomationService._parse_uuids(row.knowledge_base_ids_json),
            deep_research=row.deep_research,
            interval_minutes=row.interval_minutes,
            is_enabled=row.is_enabled,
            last_run_at=row.last_run_at,
            next_run_at=row.next_run_at,
            last_status=row.last_status,
            last_output_summary=row.last_output_summary,
            last_conversation_id=row.last_conversation_id,
            last_error=row.last_error,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def _get_entity(self, organization_id: UUID, automation_id: UUID) -> ScheduledAutomation:
        row = self._db.execute(
            select(ScheduledAutomation).where(
                ScheduledAutomation.organization_id == organization_id,
                ScheduledAutomation.id == automation_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Scheduled automation not found.")
        return row

    def list_automations(self, tenant: TenantContext) -> list[AutomationSummary]:
        """Return scheduled automations scoped to the organization."""
        rows = list(
            self._db.execute(
                select(ScheduledAutomation)
                .where(ScheduledAutomation.organization_id == tenant.organization_id)
                .order_by(ScheduledAutomation.created_at.desc())
            )
            .scalars()
            .all()
        )
        return [self._to_summary(row) for row in rows]

    def create_automation(
        self, tenant: TenantContext, payload: AutomationCreateRequest
    ) -> AutomationSummary:
        """Create a recurring scheduled automation."""
        clean_name = payload.name.strip()
        conflict = self._db.execute(
            select(ScheduledAutomation.id).where(
                ScheduledAutomation.organization_id == tenant.organization_id,
                func.lower(ScheduledAutomation.name) == clean_name.lower(),
            )
        ).scalar_one_or_none()
        if conflict is not None:
            raise ConflictException(f"Automation '{clean_name}' already exists.")

        if payload.agent_id is not None:
            agent_exists = self._db.execute(
                select(Agent.id).where(
                    Agent.organization_id == tenant.organization_id,
                    Agent.id == payload.agent_id,
                )
            ).scalar_one_or_none()
            if agent_exists is None:
                raise NotFoundException("Selected agent not found in organization.")

        valid_kbs = (
            verify_kb_scope(self._db, tenant.organization_id, payload.knowledge_base_ids)
            if payload.knowledge_base_ids
            else []
        )
        now = datetime.now(UTC)
        row = ScheduledAutomation(
            organization_id=tenant.organization_id,
            name=clean_name,
            prompt=payload.prompt.strip(),
            agent_id=payload.agent_id,
            knowledge_base_ids_json=[str(x) for x in valid_kbs],
            deep_research=payload.deep_research,
            interval_minutes=payload.interval_minutes,
            is_enabled=payload.is_enabled,
            next_run_at=(now + timedelta(minutes=payload.interval_minutes))
            if payload.is_enabled
            else None,
            last_status="scheduled" if payload.is_enabled else "paused",
            created_by_user_id=tenant.user_id,
        )
        self._db.add(row)
        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)

    def update_automation(
        self,
        tenant: TenantContext,
        automation_id: UUID,
        payload: AutomationUpdateRequest,
    ) -> AutomationSummary:
        """Update prompt, cadence, KBs, or enablement for an automation."""
        row = self._get_entity(tenant.organization_id, automation_id)

        if payload.name is not None:
            clean_name = payload.name.strip()
            conflict = self._db.execute(
                select(ScheduledAutomation.id).where(
                    ScheduledAutomation.organization_id == tenant.organization_id,
                    func.lower(ScheduledAutomation.name) == clean_name.lower(),
                    ScheduledAutomation.id != row.id,
                )
            ).scalar_one_or_none()
            if conflict is not None:
                raise ConflictException(f"Automation '{clean_name}' already exists.")
            row.name = clean_name

        if payload.prompt is not None:
            row.prompt = payload.prompt.strip()
        if payload.agent_id is not None:
            row.agent_id = payload.agent_id
        if payload.knowledge_base_ids is not None:
            valid_kbs = (
                verify_kb_scope(self._db, tenant.organization_id, payload.knowledge_base_ids)
                if payload.knowledge_base_ids
                else []
            )
            row.knowledge_base_ids_json = [str(x) for x in valid_kbs]
        if payload.deep_research is not None:
            row.deep_research = payload.deep_research
        if payload.interval_minutes is not None:
            row.interval_minutes = payload.interval_minutes
        if payload.is_enabled is not None:
            row.is_enabled = payload.is_enabled
            if payload.is_enabled:
                row.next_run_at = datetime.now(UTC) + timedelta(minutes=row.interval_minutes)
            else:
                row.next_run_at = None

        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)

    def delete_automation(self, tenant: TenantContext, automation_id: UUID) -> None:
        """Delete a scheduled automation inside organization scope."""
        row = self._get_entity(tenant.organization_id, automation_id)
        self._db.delete(row)
        self._db.commit()

    async def run_now(
        self,
        tenant: TenantContext,
        automation_id: UUID,
        chat_service: ChatService,
    ) -> AutomationSummary:
        """Execute the automation prompt via ChatService and persist summary & conversation link."""
        row = self._get_entity(tenant.organization_id, automation_id)
        now = datetime.now(UTC)
        row.last_status = "running"
        row.last_error = None
        self._db.commit()

        kb_ids = self._parse_uuids(row.knowledge_base_ids_json)
        try:
            reply = await chat_service.send_message(
                tenant,
                ChatQueryRequest(
                    agent_id=row.agent_id,
                    knowledge_base_ids=kb_ids,
                    message=row.prompt,
                    deep_research=row.deep_research,
                    allow_general_fallback=True,
                    stream=False,
                ),
            )
            row.last_run_at = datetime.now(UTC)
            row.next_run_at = (
                row.last_run_at + timedelta(minutes=row.interval_minutes)
                if row.is_enabled
                else None
            )
            row.last_status = "succeeded"
            row.last_output_summary = reply.content[:1200]
            row.last_conversation_id = reply.conversation_id
            row.last_error = None
        except Exception as exc:
            row.last_run_at = now
            row.last_status = "failed"
            row.last_error = str(exc)[:1000]

        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)
