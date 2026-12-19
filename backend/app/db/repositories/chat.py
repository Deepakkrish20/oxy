"""Tenant- and user-scoped repositories for Conversation and Message persistence."""

import uuid
from typing import Any

from sqlalchemy import delete, func, select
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
        search_query: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Conversation], int]:
        """Return paginated conversations owned by user_id, pinned first then newest."""
        filters = [
            Conversation.organization_id == organization_id,
            Conversation.user_id == user_id,
        ]
        if not include_archived:
            filters.append(Conversation.is_archived.is_(False))
        if search_query and search_query.strip():
            filters.append(Conversation.title.ilike(f"%{search_query.strip()}%"))

        total = int(
            self.db.execute(
                select(func.count()).select_from(Conversation).where(*filters)
            ).scalar_one()
        )
        items = list(
            self.db.execute(
                select(Conversation)
                .where(*filters)
                .order_by(
                    Conversation.is_pinned.desc(),
                    Conversation.updated_at.desc(),
                    Conversation.created_at.desc(),
                )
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
        active_only: bool = True,
    ) -> tuple[list[Message], int]:
        """Return paginated active messages ordered by sequence_number ascending."""
        filters = [
            Message.organization_id == organization_id,
            Message.conversation_id == conversation_id,
        ]
        if active_only:
            filters.append(Message.is_active.is_(True))
        total = int(
            self.db.execute(select(func.count()).select_from(Message).where(*filters)).scalar_one()
        )
        items = list(
            self.db.execute(
                select(Message)
                .where(*filters)
                .order_by(Message.sequence_number.asc(), Message.version_number.asc())
                .limit(limit)
                .offset(offset)
            )
            .scalars()
            .all()
        )
        return items, total

    def list_all_by_conversation(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
    ) -> list[Message]:
        """Return all active and inactive branch messages in a conversation."""
        return list(
            self.db.execute(
                select(Message)
                .where(
                    Message.organization_id == organization_id,
                    Message.conversation_id == conversation_id,
                )
                .order_by(Message.sequence_number.asc(), Message.version_number.asc())
            )
            .scalars()
            .all()
        )

    def list_recent_by_conversation(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        limit: int = 8,
    ) -> list[Message]:
        """Return the latest N active messages ordered chronologically (oldest-to-newest)."""
        if limit <= 0:
            return []
        rows = list(
            self.db.execute(
                select(Message)
                .where(
                    Message.organization_id == organization_id,
                    Message.conversation_id == conversation_id,
                    Message.is_active.is_(True),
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
        """Compute the next sequential message turn index along the active branch."""
        current_max = self.db.execute(
            select(func.coalesce(func.max(Message.sequence_number), 0)).where(
                Message.organization_id == organization_id,
                Message.conversation_id == conversation_id,
                Message.is_active.is_(True),
            )
        ).scalar_one()
        return int(current_max) + 1

    def get_next_version_number(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        parent_message_id: uuid.UUID | None,
        role: str,
    ) -> int:
        """Compute the next sibling version_number sharing (parent_message_id, role)."""
        filters = [
            Message.organization_id == organization_id,
            Message.conversation_id == conversation_id,
            Message.role == role,
        ]
        if parent_message_id is None:
            filters.append(Message.parent_message_id.is_(None))
        else:
            filters.append(Message.parent_message_id == parent_message_id)
        current_max = self.db.execute(
            select(func.coalesce(func.max(Message.version_number), 0)).where(*filters)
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
        parent_message_id: uuid.UUID | None = None,
        is_active: bool = True,
        version_number: int = 1,
    ) -> Message:
        """Persist a new message turn with optional branching, citation, and metadata payloads."""
        msg = Message(
            organization_id=organization_id,
            conversation_id=conversation_id,
            parent_message_id=parent_message_id,
            is_active=is_active,
            version_number=version_number,
            role=role,
            content=content,
            sequence_number=sequence_number,
            sources_json=citations or [],
            metadata_json=metadata or {},
        )
        return self.create(msg)

    def deactivate_from_sequence(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        min_sequence_number: int,
    ) -> None:
        """Mark active messages at or after min_sequence_number inactive for new branching."""
        rows = list(
            self.db.execute(
                select(Message).where(
                    Message.organization_id == organization_id,
                    Message.conversation_id == conversation_id,
                    Message.is_active.is_(True),
                    Message.sequence_number >= min_sequence_number,
                )
            )
            .scalars()
            .all()
        )
        for row in rows:
            row.is_active = False
        self.db.flush()

    def delete_after_sequence(
        self,
        organization_id: uuid.UUID,
        conversation_id: uuid.UUID,
        sequence_number: int,
    ) -> None:
        """Remove messages strictly after sequence_number (used for regeneration)."""
        self.db.execute(
            delete(Message).where(
                Message.organization_id == organization_id,
                Message.conversation_id == conversation_id,
                Message.sequence_number > sequence_number,
            )
        )
        self.db.flush()
