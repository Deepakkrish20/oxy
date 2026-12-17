"""Add embedding model/dimension metadata and pgvector HNSW cosine index.

Revision ID: 0003_pgvector_chunk_metadata
Revises: 2e05d5e89550
Create Date: 2026-12-17
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003_pgvector_chunk_metadata"
down_revision: str | None = "2e05d5e89550"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("document_chunks") as batch_op:
        batch_op.add_column(sa.Column("embedding_model", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("embedding_dimensions", sa.Integer(), nullable=True))
        batch_op.create_unique_constraint(
            "uq_document_chunks_doc_chunk_idx", ["document_id", "chunk_index"]
        )

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_cosine "
            "ON document_chunks USING hnsw (embedding vector_cosine_ops)"
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_document_chunks_embedding_cosine")

    with op.batch_alter_table("document_chunks") as batch_op:
        batch_op.drop_constraint("uq_document_chunks_doc_chunk_idx", type_="unique")
        batch_op.drop_column("embedding_dimensions")
        batch_op.drop_column("embedding_model")
