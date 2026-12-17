"""Tenant and principal context contracts for dependency injection (implemented by Member 4)."""

from uuid import UUID

from pydantic import BaseModel


class TenantContext(BaseModel):
    """Authenticated user and tenant scope injected into protected API endpoints."""

    user_id: UUID
    organization_id: UUID
    role: str = "member"
    allowed_knowledge_base_ids: list[UUID] | None = None
