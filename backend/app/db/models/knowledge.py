"""KnowledgeBase, Document, and DocumentChunk starter ORM models."""

import uuid
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TenantScopedMixin, TimestampMixin, UUIDPrimaryKeyMixin
from app.db.types import EmbeddingVector

if TYPE_CHECKING:
    from app.db.models.organization import Organization


class KnowledgeBase(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Logical collection of documents and embeddings within an organization."""

    __tablename__ = "knowledge_bases"
    __table_args__ = (
        UniqueConstraint("organization_id", "name", name="uq_knowledge_bases_org_name"),
    )

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    organization: Mapped["Organization"] = relationship(back_populates="knowledge_bases")
    documents: Mapped[list["Document"]] = relationship(
        back_populates="knowledge_base", cascade="all, delete-orphan"
    )
    chunks: Mapped[list["DocumentChunk"]] = relationship(
        back_populates="knowledge_base", cascade="all, delete-orphan"
    )


class Document(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Metadata record for a document stored in MinIO object storage."""

    __tablename__ = "documents"

    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(1024), nullable=False)
    content_type: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="pending", nullable=False, index=True)
    file_size_bytes: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    chunk_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    external_source_id: Mapped[str | None] = mapped_column(String(512), nullable=True, index=True)
    content_sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    boost: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    is_hidden: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False, index=True
    )

    organization: Mapped["Organization"] = relationship(back_populates="documents")
    knowledge_base: Mapped["KnowledgeBase"] = relationship(back_populates="documents")
    chunks: Mapped[list["DocumentChunk"]] = relationship(
        back_populates="document",
        cascade="all, delete-orphan",
        order_by="DocumentChunk.chunk_index",
    )


class DocumentChunk(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Vector-indexed text chunk linking Member 3's parser to Member 1's RAG pipeline."""

    __tablename__ = "document_chunks"
    __table_args__ = (
        UniqueConstraint("document_id", "chunk_index", name="uq_document_chunks_doc_chunk_idx"),
        Index(
            "ix_document_chunks_embedding_cosine",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
    )

    document_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        "metadata", JSON, default=dict, nullable=False
    )
    embedding_model: Mapped[str | None] = mapped_column(String(120), nullable=True)
    embedding_dimensions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    embedding: Mapped[list[float] | None] = mapped_column(EmbeddingVector(768), nullable=True)

    organization: Mapped["Organization"] = relationship(back_populates="document_chunks")
    document: Mapped["Document"] = relationship(back_populates="chunks")
    knowledge_base: Mapped["KnowledgeBase"] = relationship(back_populates="chunks")


class DocumentSet(Base, UUIDPrimaryKeyMixin, TimestampMixin, TenantScopedMixin):
    """Curated collection grouping Knowledge Bases and Connectors with access controls."""

    __tablename__ = "document_sets"
    __table_args__ = (
        UniqueConstraint("organization_id", "name", name="uq_document_sets_org_name"),
    )

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_public: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", nullable=False
    )
    user_ids_json: Mapped[list[str]] = mapped_column(
        JSON, default=list, server_default="[]", nullable=False
    )
    group_ids_json: Mapped[list[str]] = mapped_column(
        JSON, default=list, server_default="[]", nullable=False
    )
    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True
    )

    organization: Mapped["Organization"] = relationship(back_populates="document_sets")
    knowledge_base_links: Mapped[list["DocumentSetKnowledgeBase"]] = relationship(
        back_populates="document_set", cascade="all, delete-orphan"
    )
    connector_links: Mapped[list["DocumentSetConnector"]] = relationship(
        back_populates="document_set", cascade="all, delete-orphan"
    )


class DocumentSetKnowledgeBase(Base):
    """Join link attaching a KnowledgeBase to a DocumentSet."""

    __tablename__ = "document_set_knowledge_bases"

    document_set_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("document_sets.id", ondelete="CASCADE"),
        primary_key=True,
    )
    knowledge_base_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"),
        primary_key=True,
    )

    document_set: Mapped["DocumentSet"] = relationship(back_populates="knowledge_base_links")


class DocumentSetConnector(Base):
    """Join link attaching a ConnectorConfig to a DocumentSet."""

    __tablename__ = "document_set_connectors"

    document_set_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("document_sets.id", ondelete="CASCADE"),
        primary_key=True,
    )
    connector_config_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("connector_configs.id", ondelete="CASCADE"),
        primary_key=True,
    )

    document_set: Mapped["DocumentSet"] = relationship(back_populates="connector_links")
