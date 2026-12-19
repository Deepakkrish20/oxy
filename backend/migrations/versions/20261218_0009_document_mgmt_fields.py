"""Add file_size_bytes, chunk_count, and error_message columns to documents table.

Revision ID: 0009_document_mgmt_fields
Revises: 0008_llm_provider_configs
Create Date: 2026-12-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009_document_mgmt_fields"
down_revision: str | Sequence[str] | None = "0008_llm_provider_configs"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Extend documents with byte size, indexed chunk counter, and failure details."""
    op.add_column("documents", sa.Column("file_size_bytes", sa.BigInteger(), nullable=True))
    op.add_column(
        "documents",
        sa.Column("chunk_count", sa.Integer(), nullable=False, server_default=sa.text("0")),
    )
    op.add_column("documents", sa.Column("error_message", sa.Text(), nullable=True))


def downgrade() -> None:
    """Remove extended document lifecycle columns."""
    op.drop_column("documents", "error_message")
    op.drop_column("documents", "chunk_count")
    op.drop_column("documents", "file_size_bytes")
