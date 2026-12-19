"""Add branching columns (parent_message_id, is_active, version_number) and active partial index.

Revision ID: 0012_message_branching
Revises: 0011_user_projects
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0012_message_branching"
down_revision: str | Sequence[str] | None = "0011_user_projects"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add branching columns and replace sequence constraint with an active partial index."""
    op.add_column(
        "messages",
        sa.Column(
            "parent_message_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("messages.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column(
        "messages",
        sa.Column(
            "is_active",
            sa.Boolean(),
            server_default=sa.text("true"),
            nullable=False,
        ),
    )
    op.add_column(
        "messages",
        sa.Column(
            "version_number",
            sa.Integer(),
            server_default=sa.text("1"),
            nullable=False,
        ),
    )
    op.create_index("ix_messages_parent_message_id", "messages", ["parent_message_id"])
    op.create_index("ix_messages_is_active", "messages", ["is_active"])
    op.drop_constraint("uq_messages_conversation_seq", "messages", type_="unique")
    op.create_index(
        "uq_messages_conv_active_seq",
        "messages",
        ["conversation_id", "sequence_number"],
        unique=True,
        postgresql_where=sa.text("is_active = true"),
    )


def downgrade() -> None:
    """Restore original unique constraint and drop branching columns."""
    op.drop_index("uq_messages_conv_active_seq", table_name="messages")
    op.create_unique_constraint(
        "uq_messages_conversation_seq",
        "messages",
        ["conversation_id", "sequence_number"],
    )
    op.drop_index("ix_messages_is_active", table_name="messages")
    op.drop_index("ix_messages_parent_message_id", table_name="messages")
    op.drop_column("messages", "version_number")
    op.drop_column("messages", "is_active")
    op.drop_column("messages", "parent_message_id")
