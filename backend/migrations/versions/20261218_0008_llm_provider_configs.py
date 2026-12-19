"""Create tenant-scoped llm_provider_configs table for multi-provider LLM routing.

Revision ID: 0008_llm_provider_configs
Revises: 0007_chat_ux_enhancements
Create Date: 2026-12-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008_llm_provider_configs"
down_revision: str | Sequence[str] | None = "0007_chat_ux_enhancements"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create llm_provider_configs table with tenant foreign key and indexes."""
    op.create_table(
        "llm_provider_configs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("provider_type", sa.String(length=64), nullable=False),
        sa.Column("base_url", sa.String(length=512), nullable=True),
        sa.Column("encrypted_api_key", sa.Text(), nullable=True),
        sa.Column("default_model", sa.String(length=160), nullable=False),
        sa.Column(
            "available_models",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("'[]'"),
        ),
        sa.Column("priority", sa.Integer(), nullable=False, server_default=sa.text("100")),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("settings_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.UniqueConstraint("organization_id", "name", name="uq_llm_provider_org_name"),
    )
    op.create_index(
        op.f("ix_llm_provider_configs_organization_id"),
        "llm_provider_configs",
        ["organization_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_llm_provider_configs_provider_type"),
        "llm_provider_configs",
        ["provider_type"],
        unique=False,
    )
    op.create_index(
        op.f("ix_llm_provider_configs_is_default"),
        "llm_provider_configs",
        ["is_default"],
        unique=False,
    )
    op.create_index(
        op.f("ix_llm_provider_configs_is_active"),
        "llm_provider_configs",
        ["is_active"],
        unique=False,
    )


def downgrade() -> None:
    """Drop llm_provider_configs table and indexes."""
    op.drop_index(op.f("ix_llm_provider_configs_is_active"), table_name="llm_provider_configs")
    op.drop_index(op.f("ix_llm_provider_configs_is_default"), table_name="llm_provider_configs")
    op.drop_index(op.f("ix_llm_provider_configs_provider_type"), table_name="llm_provider_configs")
    op.drop_index(
        op.f("ix_llm_provider_configs_organization_id"), table_name="llm_provider_configs"
    )
    op.drop_table("llm_provider_configs")
