"""Mandatory permission-filtering contracts for tenant- and RBAC-scoped RAG retrieval."""

from dataclasses import dataclass, field
from uuid import UUID

from app.schemas.rag import RetrievalQueryDTO


@dataclass(frozen=True)
class RetrievalPermissions:
    """Mandatory access-control scope applied to every RAG retrieval request."""

    organization_id: UUID
    allowed_knowledge_base_ids: list[UUID] | None = None
    required_metadata_scope: dict[str, str | int | float | bool] = field(default_factory=dict)


def apply_permission_filters(
    query: RetrievalQueryDTO,
    permissions: RetrievalPermissions,
) -> RetrievalQueryDTO | None:
    """Enforce mandatory tenant, knowledge-base, and metadata access filters.

    Returns None when the intersection of requested and permitted knowledge bases is empty,
    signaling that retrieval must return zero results without querying storage.
    """
    if query.organization_id != permissions.organization_id:
        return None

    effective_kb_ids = list(query.knowledge_base_ids)
    if permissions.allowed_knowledge_base_ids is not None:
        allowed_set = set(permissions.allowed_knowledge_base_ids)
        if not allowed_set:
            return None
        if effective_kb_ids:
            effective_kb_ids = [kb_id for kb_id in effective_kb_ids if kb_id in allowed_set]
            if not effective_kb_ids:
                return None
        else:
            effective_kb_ids = list(permissions.allowed_knowledge_base_ids)

    merged_metadata = dict(query.metadata_filters)
    # Security scope overrides user-supplied metadata filters on conflicting keys
    merged_metadata.update(permissions.required_metadata_scope)

    return query.model_copy(
        update={
            "organization_id": permissions.organization_id,
            "knowledge_base_ids": effective_kb_ids,
            "metadata_filters": merged_metadata,
        }
    )
