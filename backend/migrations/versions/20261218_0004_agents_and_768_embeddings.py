"""Add Agent models, conversation.agent_id binding, and align pgvector dimensions to 768.

Revision ID: 0004_agents_and_768_embeddings
Revises: 0003_pgvector_chunk_metadata
Create Date: 2026-12-18
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_agents_and_768_embeddings"
down_revision: str | None = "0003_pgvector_chunk_metadata"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "agents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("system_prompt", sa.Text(), nullable=False),
        sa.Column("model_provider", sa.String(length=80), nullable=True),
        sa.Column("model_name", sa.String(length=120), nullable=True),
        sa.Column("allow_general_fallback", sa.Boolean(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "name", name="uq_agents_org_name"),
    )
    op.create_index("ix_agents_organization_id", "agents", ["organization_id"], unique=False)
    op.create_index("ix_agents_is_active", "agents", ["is_active"], unique=False)
    op.create_index(
        "ix_agents_created_by_user_id", "agents", ["created_by_user_id"], unique=False
    )

    op.create_table(
        "agent_knowledge_bases",
        sa.Column("agent_id", sa.Uuid(), nullable=False),
        sa.Column("knowledge_base_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["agent_id"], ["agents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["knowledge_base_id"], ["knowledge_bases.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("agent_id", "knowledge_base_id"),
    )

    with op.batch_alter_table("conversations") as batch_op:
        batch_op.add_column(sa.Column("agent_id", sa.Uuid(), nullable=True))
        batch_op.create_foreign_key(
            "fk_conversations_agent_id",
            "agents",
            ["agent_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_conversations_agent_id", ["agent_id"], unique=False)

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_document_chunks_embedding_cosine")
        op.execute("ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(768)")
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_cosine "
            "ON document_chunks USING hnsw (embedding vector_cosine_ops)"
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_document_chunks_embedding_cosine")
        op.execute("ALTER TABLE document_chunks ALTER COLUMN embedding TYPE vector(1536)")
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_cosine "
            "ON document_chunks USING hnsw (embedding vector_cosine_ops)"
        )

    with op.batch_alter_table("conversations") as batch_op:
        batch_op.drop_index("ix_conversations_agent_id")
        batch_op.drop_constraint("fk_conversations_agent_id", type_="foreignkey")
        batch_op.drop_column("agent_id")

    op.drop_table("agent_knowledge_bases")
    op.drop_index("ix_agents_created_by_user_id", table_name="agents")
    op.drop_index("ix_agents_is_active", table_name="agents")
    op.drop_index("ix_agents_organization_id", table_name="agents")
    op.drop_table("agents")
