"""Add agents.enabled_tools and PostgreSQL GIN full-text index for hybrid search.

Revision ID: 0006_hybrid_search_and_agent_tools
Revises: 0005_connector_sync_schedules
Create Date: 2026-12-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006_hybrid_and_tools"
down_revision: str | None = "0005_connector_sync_schedules"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("agents") as batch_op:
        batch_op.add_column(
            sa.Column("enabled_tools", sa.JSON(), nullable=False, server_default="[]")
        )

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_document_chunks_content_fts "
            "ON document_chunks USING gin (to_tsvector('english', content))"
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_document_chunks_content_fts")

    with op.batch_alter_table("agents") as batch_op:
        batch_op.drop_column("enabled_tools")
