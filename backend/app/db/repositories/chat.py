"""Tenant- and user-scoped repositories for Conversation and Message persistence."""

import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import Conversation, Message
from app.db.repositories.base import TenantScopedRepository


class ConversationRepository(TenantScopedRepository[Conversation]):
    """Data access layer for conversations enforcing tenant and user ownership."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=Conversation)

    def list_by_user(
        self,
        organization_id: uuid.UUID,
        user_id: uuid.UUID,
        include_archived: bool = False,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Conversation], int]:
        """Return paginated conversations owned by user_id inside organization_id."""
        filters = [
            Conversation.organization_id == organization_id,
            Conversation.user_id == user_id,
        ]
        if not include_archived:
            filters.append(Conversation.is_archived.is_(False))

        total = int(
            self.db.execute(
                select(func.count()).select_from(Conversation).where(*filters)
            ).scalar_one()
        )
        items = list(
            self.db.execute(
                select(Conversation)
                .where(*filters)
                .order_by(Conversation.updated_at.desc(), Conversation.created_at.desc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total


class MessageRepository(TenantScopedRepository[Message]):
    """Data access layer for ordered messages within tenant-scoped conversations."""

    def __init__(self, db: Session) -> None:
        super().__init__(db=db, model=Message)

    def list_by_conversation(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Message], int]:
        """Return paginated messages ordered by sequence_number ascending."""
        filters = [
            Message.organization_id == organization_id,
            Message.conversation_id == conversation_id,
        ]
        total = int(
            self.db.execute(select(func.count()).select_from(Message).where(*filters)).scalar_one()
        )
        items = list(
            self.db.execute(
                select(Message)
                .where(*filters)
                .order_by(Message.sequence_number.asc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    def list_recent_by_conversation(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        limit: int = 8,
    ) -> list[Message]:
        """Return the latest N messages ordered chronologically (oldest-to-newest)."""
        if limit <= 0:
            return []
        rows = list(
            self.db.execute(
                select(Message)
                .where(
                    Message.organization_id == organization_id,
                    Message.conversation_id == conversation_id,
                )
                .order_by(Message.sequence_number.desc())
                .limit(limit)
            )
            .scalars()
            .all()
        )
        rows.reverse()
        return rows

    def get_next_sequence_number(
        self, organization_id: uuid.UUID, conversation_id: uuid.UUID
    ) -> int:
        """Compute the next sequential message turn index inside a conversation."""
        current_max = self.db.execute(
            select(func.coalesce(func.max(Message.sequence_number), 0)).where(
                Message.organization_id == organization_id,
                Message.conversation_id == conversation_id,
            )
        ).scalar_one()
        return int(current_max) + 1

    def add_message(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        role: str,
        content: str,
        sequence_number: int,
        citations: list[dict[str, Any]] | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> Message:
        """Persist a new message turn with optional citation and metadata payloads."""
        msg = Message(
            organization_id=organization_id,
            conversation_id=conversation_id,
            role=role,
            content=content,
            sequence_number=sequence_number,
            sources_json=citations or [],
            metadata_json=metadata or {},
        )
        return self.create(msg)
