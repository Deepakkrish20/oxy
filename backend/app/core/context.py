"""Authenticated tenant and user context shared across services and API dependencies."""

from uuid import UUID

from pydantic import BaseModel


class TenantContext(BaseModel):
    """Authenticated user and tenant scope injected into protected services/endpoints."""

    user_id: UUID
    organization_id: UUID
    role: str = "member"
    allowed_knowledge_base_ids: list[UUID] | None = None
