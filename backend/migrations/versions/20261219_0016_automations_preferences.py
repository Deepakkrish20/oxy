"""Add ScheduledAutomation table and User preferences_json column.

Revision ID: 0016_automations_preferences
Revises: 0015_agents_skills_integrations
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0016_automations_preferences"
down_revision: str | Sequence[str] | None = "0015_agents_skills_integrations"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add scheduled_automations table and users.preferences_json."""
    op.add_column(
        "users",
        sa.Column(
            "preferences_json",
            sa.JSON(),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
    )

    op.create_table(
        "scheduled_automations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column(
            "agent_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("agents.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "knowledge_base_ids_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False
        ),
        sa.Column(
            "deep_research", sa.Boolean(), server_default=sa.text("false"), nullable=False
        ),
        sa.Column("interval_minutes", sa.Integer(), server_default="1440", nullable=False),
        sa.Column("is_enabled", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("last_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_status", sa.String(length=40), nullable=True),
        sa.Column("last_output_summary", sa.Text(), nullable=True),
        sa.Column("last_conversation_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column(
            "created_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.UniqueConstraint("organization_id", "name", name="uq_scheduled_automations_org_name"),
    )
    op.create_index(
        "ix_scheduled_automations_organization_id", "scheduled_automations", ["organization_id"]
    )
    op.create_index(
        "ix_scheduled_automations_is_enabled", "scheduled_automations", ["is_enabled"]
    )


def downgrade() -> None:
    """Drop scheduled_automations and users.preferences_json."""
    op.drop_index("ix_scheduled_automations_is_enabled", table_name="scheduled_automations")
    op.drop_index(
        "ix_scheduled_automations_organization_id", table_name="scheduled_automations"
    )
    op.drop_table("scheduled_automations")
    op.drop_column("users", "preferences_json")
