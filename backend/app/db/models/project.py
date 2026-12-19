"""UserProject and ProjectFileLink ORM models for workspace project folders."""

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TenantScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.db.models.conversation import Conversation
    from app.db.models.knowledge import Document
    from app.db.models.organization import Organization
    from app.db.models.user import User


class UserProject(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """User-owned workspace project folder holding instructions, files, and chats."""

    __tablename__ = "user_projects"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    organization: Mapped["Organization"] = relationship(back_populates="projects")
    user: Mapped["User"] = relationship(back_populates="projects")
    conversations: Mapped[list["Conversation"]] = relationship(back_populates="project")
    file_links: Mapped[list["ProjectFileLink"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )


class ProjectFileLink(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Links an indexed Document to a UserProject for automatic context injection."""

    __tablename__ = "project_files"
    __table_args__ = (
        UniqueConstraint("project_id", "document_id", name="uq_project_files_project_doc"),
    )

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("user_projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    project: Mapped["UserProject"] = relationship(back_populates="file_links")
    document: Mapped["Document"] = relationship()
