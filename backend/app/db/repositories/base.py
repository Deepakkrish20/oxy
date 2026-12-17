"""Repository pattern base classes enforcing strict organization tenant isolation."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.base import Base, TenantScopedMixin


class TenantScopedRepository[ModelT: Base]:
    """Base repository requiring explicit organization_id on every read, count, and delete."""

    def __init__(self, db: Session, model: type[ModelT]) -> None:
        if not issubclass(model, TenantScopedMixin):
            raise TypeError(f"{model.__name__} must inherit TenantScopedMixin.")
        self.db = db
        self.model = model

    def get_by_id(self, organization_id: uuid.UUID, entity_id: uuid.UUID) -> ModelT | None:
        """Fetch a single record strictly scoped to organization_id."""
        stmt = select(self.model).where(
            self.model.organization_id == organization_id,
            self.model.id == entity_id,
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def list_by_organization(
        self,
        organization_id: uuid.UUID,
        limit: int = 50,
        offset: int = 0,
    ) -> list[ModelT]:
        """List records strictly scoped to organization_id."""
        stmt = (
            select(self.model)
            .where(self.model.organization_id == organization_id)
            .limit(limit)
            .offset(offset)
        )
        return list(self.db.execute(stmt).scalars().all())

    def count_by_organization(self, organization_id: uuid.UUID) -> int:
        """Count records belonging to organization_id."""
        stmt = (
            select(func.count())
            .select_from(self.model)
            .where(self.model.organization_id == organization_id)
        )
        return int(self.db.execute(stmt).scalar_one())

    def create(self, entity: ModelT) -> ModelT:
        """Persist a new tenant-scoped entity and refresh database defaults."""
        if getattr(entity, "organization_id", None) is None:
            raise ValueError(f"{self.model.__name__} requires organization_id.")
        self.db.add(entity)
        self.db.flush()
        self.db.refresh(entity)
        return entity

    def delete_by_id(self, organization_id: uuid.UUID, entity_id: uuid.UUID) -> bool:
        """Delete a record strictly scoped to organization_id."""
        entity = self.get_by_id(organization_id, entity_id)
        if entity is None:
            return False
        self.db.delete(entity)
        self.db.flush()
        return True
