"""Add Document boost/is_hidden columns and DocumentSet collection tables.

Revision ID: 0014_document_sets_and_explorer
Revises: 0013_workspace_settings
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0014_document_sets_and_explorer"
down_revision: str | Sequence[str] | None = "0013_workspace_settings"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add Document Explorer columns and DocumentSet + link tables."""
    op.add_column(
        "documents",
        sa.Column("boost", sa.Integer(), server_default="0", nullable=False),
    )
    op.add_column(
        "documents",
        sa.Column("is_hidden", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )
    op.create_index("ix_documents_is_hidden", "documents", ["is_hidden"])

    op.create_table(
        "document_sets",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("is_public", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("user_ids_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False),
        sa.Column("group_ids_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("organization_id", "name", name="uq_document_sets_org_name"),
    )
    op.create_index(
        "ix_document_sets_organization_id", "document_sets", ["organization_id"]
    )

    op.create_table(
        "document_set_knowledge_bases",
        sa.Column(
            "document_set_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("document_sets.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
        sa.Column(
            "knowledge_base_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
    )

    op.create_table(
        "document_set_connectors",
        sa.Column(
            "document_set_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("document_sets.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
        sa.Column(
            "connector_config_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("connector_configs.id", ondelete="CASCADE"),
            primary_key=True,
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Drop DocumentSet tables and Document Explorer columns."""
    op.drop_table("document_set_connectors")
    op.drop_table("document_set_knowledge_bases")
    op.drop_index("ix_document_sets_organization_id", table_name="document_sets")
    op.drop_table("document_sets")
    op.drop_index("ix_documents_is_hidden", table_name="documents")
    op.drop_column("documents", "is_hidden")
    op.drop_column("documents", "boost")
