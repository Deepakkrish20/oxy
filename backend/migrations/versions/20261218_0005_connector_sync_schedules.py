"""Add connector_configs, connector_sync_runs, and document external sync metadata.

Revision ID: 0005_connector_sync_schedules
Revises: 0004_agents_and_768_embeddings
Create Date: 2026-12-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005_connector_sync_schedules"
down_revision: str | None = "0004_agents_and_768_embeddings"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("documents") as batch_op:
        batch_op.add_column(sa.Column("external_source_id", sa.String(length=512), nullable=True))
        batch_op.add_column(sa.Column("content_sha256", sa.String(length=64), nullable=True))
        batch_op.create_index(
            "ix_documents_external_source_id", ["external_source_id"], unique=False
        )

    op.create_table(
        "connector_configs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("knowledge_base_id", sa.Uuid(), nullable=False),
        sa.Column("connector_type", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("config", sa.JSON(), nullable=False),
        sa.Column("credentials_encrypted", sa.Text(), nullable=True),
        sa.Column("sync_interval_minutes", sa.Integer(), nullable=True),
        sa.Column("is_enabled", sa.Boolean(), nullable=False),
        sa.Column("last_sync_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_sync_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_sync_status", sa.String(length=40), nullable=False),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("created_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["knowledge_base_id"], ["knowledge_bases.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "name", name="uq_connector_configs_org_name"),
    )
    op.create_index(
        "ix_connector_configs_organization_id",
        "connector_configs",
        ["organization_id"],
        unique=False,
    )
    op.create_index(
        "ix_connector_configs_knowledge_base_id",
        "connector_configs",
        ["knowledge_base_id"],
        unique=False,
    )
    op.create_index(
        "ix_connector_configs_connector_type",
        "connector_configs",
        ["connector_type"],
        unique=False,
    )
    op.create_index(
        "ix_connector_configs_is_enabled", "connector_configs", ["is_enabled"], unique=False
    )
    op.create_index(
        "ix_connector_configs_next_sync_at", "connector_configs", ["next_sync_at"], unique=False
    )
    op.create_index(
        "ix_connector_configs_last_sync_status",
        "connector_configs",
        ["last_sync_status"],
        unique=False,
    )

    op.create_table(
        "connector_sync_runs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("connector_config_id", sa.Uuid(), nullable=False),
        sa.Column("trigger_type", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False),
        sa.Column("items_fetched", sa.Integer(), nullable=False),
        sa.Column("items_synced", sa.Integer(), nullable=False),
        sa.Column("items_skipped", sa.Integer(), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["connector_config_id"], ["connector_configs.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_connector_sync_runs_organization_id",
        "connector_sync_runs",
        ["organization_id"],
        unique=False,
    )
    op.create_index(
        "ix_connector_sync_runs_connector_config_id",
        "connector_sync_runs",
        ["connector_config_id"],
        unique=False,
    )
    op.create_index(
        "ix_connector_sync_runs_status", "connector_sync_runs", ["status"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_connector_sync_runs_status", table_name="connector_sync_runs")
    op.drop_index("ix_connector_sync_runs_connector_config_id", table_name="connector_sync_runs")
    op.drop_index("ix_connector_sync_runs_organization_id", table_name="connector_sync_runs")
    op.drop_table("connector_sync_runs")

    op.drop_index("ix_connector_configs_last_sync_status", table_name="connector_configs")
    op.drop_index("ix_connector_configs_next_sync_at", table_name="connector_configs")
    op.drop_index("ix_connector_configs_is_enabled", table_name="connector_configs")
    op.drop_index("ix_connector_configs_connector_type", table_name="connector_configs")
    op.drop_index("ix_connector_configs_knowledge_base_id", table_name="connector_configs")
    op.drop_index("ix_connector_configs_organization_id", table_name="connector_configs")
    op.drop_table("connector_configs")

    with op.batch_alter_table("documents") as batch_op:
        batch_op.drop_index("ix_documents_external_source_id")
        batch_op.drop_column("content_sha256")
        batch_op.drop_column("external_source_id")
