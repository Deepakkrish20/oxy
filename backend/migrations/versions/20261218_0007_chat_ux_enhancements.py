"""Add conversation pinning and message feedback fields for Onyx-grade chat UX.

Revision ID: 0007_chat_ux_enhancements
Revises: 0006_hybrid_and_tools
Create Date: 2026-12-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007_chat_ux_enhancements"
down_revision: str | None = "0006_hybrid_and_tools"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("conversations") as batch_op:
        batch_op.add_column(
            sa.Column("is_pinned", sa.Boolean(), nullable=False, server_default=sa.false())
        )

    with op.batch_alter_table("messages") as batch_op:
        batch_op.add_column(sa.Column("feedback", sa.String(length=16), nullable=True))
        batch_op.add_column(sa.Column("feedback_comment", sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("messages") as batch_op:
        batch_op.drop_column("feedback_comment")
        batch_op.drop_column("feedback")

    with op.batch_alter_table("conversations") as batch_op:
        batch_op.drop_column("is_pinned")
