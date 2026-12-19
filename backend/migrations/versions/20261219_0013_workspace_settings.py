"""Add settings_json JSON column to organizations for workspace/model/web-search preferences.

Revision ID: 0013_workspace_settings
Revises: 0012_message_branching
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0013_workspace_settings"
down_revision: str | Sequence[str] | None = "0012_message_branching"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add settings_json column to organizations."""
    op.add_column(
        "organizations",
        sa.Column(
            "settings_json",
            sa.JSON(),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Drop settings_json column from organizations."""
    op.drop_column("organizations", "settings_json")
