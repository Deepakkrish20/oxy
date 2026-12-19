"""Add RBAC fields, UserGroups, PersonalAccessTokens, and ServiceApiKeys.

Revision ID: 0010_auth_rbac_tokens
Revises: 0009_document_mgmt_fields
Create Date: 2026-12-19
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010_auth_rbac_tokens"
down_revision: str | Sequence[str] | None = "0009_document_mgmt_fields"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Extend roles/users and add user_groups, personal_access_tokens, and service_api_keys."""
    op.add_column(
        "roles",
        sa.Column("permissions", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
    )
    op.add_column(
        "roles",
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    op.add_column(
        "users",
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column(
        "users",
        sa.Column("last_login_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "user_groups",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.UniqueConstraint("organization_id", "name", name="uq_user_groups_org_name"),
    )
    op.create_index("ix_user_groups_organization_id", "user_groups", ["organization_id"])

    op.create_table(
        "user_group_memberships",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "group_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("user_groups.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.UniqueConstraint("group_id", "user_id", name="uq_user_group_memberships_pair"),
    )
    op.create_index(
        "ix_user_group_memberships_organization_id", "user_group_memberships", ["organization_id"]
    )
    op.create_index("ix_user_group_memberships_group_id", "user_group_memberships", ["group_id"])
    op.create_index("ix_user_group_memberships_user_id", "user_group_memberships", ["user_id"])

    op.create_table(
        "personal_access_tokens",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("token_display", sa.String(length=64), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_revoked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.UniqueConstraint("token_hash", name="uq_personal_access_tokens_token_hash"),
    )
    op.create_index(
        "ix_personal_access_tokens_organization_id", "personal_access_tokens", ["organization_id"]
    )
    op.create_index("ix_personal_access_tokens_user_id", "personal_access_tokens", ["user_id"])
    op.create_index(
        "ix_personal_access_tokens_token_hash", "personal_access_tokens", ["token_hash"]
    )

    op.create_table(
        "service_api_keys",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "created_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("key_display", sa.String(length=64), nullable=False),
        sa.Column("key_hash", sa.String(length=64), nullable=False),
        sa.Column("role", sa.String(length=64), nullable=False, server_default="member"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.UniqueConstraint("key_hash", name="uq_service_api_keys_key_hash"),
    )
    op.create_index(
        "ix_service_api_keys_organization_id", "service_api_keys", ["organization_id"]
    )
    op.create_index("ix_service_api_keys_key_hash", "service_api_keys", ["key_hash"])


def downgrade() -> None:
    """Revert RBAC extensions, user groups, PATs, and service API keys."""
    op.drop_index("ix_service_api_keys_key_hash", table_name="service_api_keys")
    op.drop_index("ix_service_api_keys_organization_id", table_name="service_api_keys")
    op.drop_table("service_api_keys")

    op.drop_index("ix_personal_access_tokens_token_hash", table_name="personal_access_tokens")
    op.drop_index("ix_personal_access_tokens_user_id", table_name="personal_access_tokens")
    op.drop_index("ix_personal_access_tokens_organization_id", table_name="personal_access_tokens")
    op.drop_table("personal_access_tokens")

    op.drop_index("ix_user_group_memberships_user_id", table_name="user_group_memberships")
    op.drop_index("ix_user_group_memberships_group_id", table_name="user_group_memberships")
    op.drop_index("ix_user_group_memberships_organization_id", table_name="user_group_memberships")
    op.drop_table("user_group_memberships")

    op.drop_index("ix_user_groups_organization_id", table_name="user_groups")
    op.drop_table("user_groups")

    op.drop_column("users", "last_login_at")
    op.drop_column("users", "is_verified")
    op.drop_column("roles", "is_system")
    op.drop_column("roles", "permissions")
