"""Add Agent studio fields plus Skill and ActionIntegration tables.

Revision ID: 0015_agents_skills_integrations
Revises: 0014_document_sets_and_explorer
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0015_agents_skills_integrations"
down_revision: str | Sequence[str] | None = "0014_document_sets_and_explorer"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Extend agents and create skills and action_integrations tables."""
    op.add_column(
        "agents",
        sa.Column("is_featured", sa.Boolean(), server_default=sa.text("false"), nullable=False),
    )
    op.add_column(
        "agents",
        sa.Column("is_public", sa.Boolean(), server_default=sa.text("true"), nullable=False),
    )
    op.add_column(
        "agents",
        sa.Column("display_priority", sa.Integer(), server_default="100", nullable=False),
    )
    op.add_column(
        "agents",
        sa.Column("starter_prompts_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False),
    )
    op.add_column(
        "agents",
        sa.Column(
            "document_set_ids_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False
        ),
    )
    op.add_column(
        "agents",
        sa.Column("skill_ids_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False),
    )
    op.add_column(
        "agents",
        sa.Column("integration_ids_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False),
    )

    op.create_table(
        "skills",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("description", sa.Text(), server_default="", nullable=False),
        sa.Column("instructions_markdown", sa.Text(), nullable=False),
        sa.Column("is_public", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("is_enabled", sa.Boolean(), server_default=sa.text("true"), nullable=False),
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
        sa.UniqueConstraint("organization_id", "slug", name="uq_skills_org_slug"),
    )
    op.create_index("ix_skills_organization_id", "skills", ["organization_id"])
    op.create_index("ix_skills_slug", "skills", ["slug"])
    op.create_index("ix_skills_is_enabled", "skills", ["is_enabled"])

    op.create_table(
        "action_integrations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("kind", sa.String(length=32), server_default="mcp", nullable=False),
        sa.Column("description", sa.Text(), server_default="", nullable=False),
        sa.Column("endpoint_url", sa.String(length=2048), nullable=False),
        sa.Column("auth_type", sa.String(length=32), server_default="none", nullable=False),
        sa.Column("auth_header_name", sa.String(length=120), nullable=True),
        sa.Column("credentials_encrypted", sa.Text(), nullable=True),
        sa.Column("openapi_spec_json", sa.JSON(), nullable=True),
        sa.Column(
            "discovered_tools_json", sa.JSON(), server_default=sa.text("'[]'"), nullable=False
        ),
        sa.Column("is_public", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("is_enabled", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("last_probe_status", sa.String(length=40), nullable=True),
        sa.Column("last_probe_error", sa.Text(), nullable=True),
        sa.Column("last_probe_at", sa.DateTime(timezone=True), nullable=True),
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
        sa.UniqueConstraint("organization_id", "name", name="uq_action_integrations_org_name"),
    )
    op.create_index(
        "ix_action_integrations_organization_id", "action_integrations", ["organization_id"]
    )
    op.create_index("ix_action_integrations_kind", "action_integrations", ["kind"])
    op.create_index("ix_action_integrations_is_enabled", "action_integrations", ["is_enabled"])


def downgrade() -> None:
    """Drop action_integrations, skills, and extra agent columns."""
    op.drop_index("ix_action_integrations_is_enabled", table_name="action_integrations")
    op.drop_index("ix_action_integrations_kind", table_name="action_integrations")
    op.drop_index("ix_action_integrations_organization_id", table_name="action_integrations")
    op.drop_table("action_integrations")

    op.drop_index("ix_skills_is_enabled", table_name="skills")
    op.drop_index("ix_skills_slug", table_name="skills")
    op.drop_index("ix_skills_organization_id", table_name="skills")
    op.drop_table("skills")

    op.drop_column("agents", "integration_ids_json")
    op.drop_column("agents", "skill_ids_json")
    op.drop_column("agents", "document_set_ids_json")
    op.drop_column("agents", "starter_prompts_json")
    op.drop_column("agents", "display_priority")
    op.drop_column("agents", "is_public")
    op.drop_column("agents", "is_featured")
