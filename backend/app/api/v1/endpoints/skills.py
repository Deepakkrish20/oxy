"""Workspace & Admin Slash Skills CRUD endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import TenantContext, get_current_tenant_context, get_db_session
from app.schemas.common import ApiResponse
from app.schemas.skills import (
    SkillCreateRequest,
    SkillMarkdownImportRequest,
    SkillSummary,
    SkillUpdateRequest,
)
from app.services.skills.service import SkillService

router = APIRouter(prefix="/skills", tags=["Skills"])


@router.get(
    "",
    response_model=ApiResponse[list[SkillSummary]],
    summary="List slash skills",
)
def list_skills(
    include_builtin: bool = Query(default=True),
    enabled_only: bool = Query(default=False),
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[list[SkillSummary]]:
    """Return workspace custom skills merged with built-in slash commands."""
    items = SkillService(db).list_skills(
        tenant=tenant,
        include_builtin=include_builtin,
        enabled_only=enabled_only,
    )
    return ApiResponse(success=True, data=items)


@router.post(
    "",
    response_model=ApiResponse[SkillSummary],
    summary="Create custom slash skill",
)
def create_skill(
    payload: SkillCreateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SkillSummary]:
    """Create a custom /command slash skill."""
    created = SkillService(db).create_skill(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message=f"Created skill '/{created.slug}'.", data=created)


@router.post(
    "/import-markdown",
    response_model=ApiResponse[SkillSummary],
    summary="Import SKILL.md bundle",
)
def import_skill_markdown(
    payload: SkillMarkdownImportRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SkillSummary]:
    """Parse SKILL.md frontmatter + markdown instructions and create a skill."""
    created = SkillService(db).import_markdown(tenant=tenant, payload=payload)
    return ApiResponse(success=True, message=f"Imported skill '/{created.slug}'.", data=created)


@router.patch(
    "/{skill_id}",
    response_model=ApiResponse[SkillSummary],
    summary="Update custom slash skill",
)
def update_skill(
    skill_id: UUID,
    payload: SkillUpdateRequest,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[SkillSummary]:
    """Update instructions, slash slug, or enabled state for a custom skill."""
    updated = SkillService(db).update_skill(tenant=tenant, skill_id=skill_id, payload=payload)
    return ApiResponse(success=True, message=f"Updated skill '/{updated.slug}'.", data=updated)


@router.delete(
    "/{skill_id}",
    response_model=ApiResponse[dict[str, str]],
    summary="Delete custom slash skill",
)
def delete_skill(
    skill_id: UUID,
    tenant: TenantContext = Depends(get_current_tenant_context),
    db: Session = Depends(get_db_session),
) -> ApiResponse[dict[str, str]]:
    """Delete a custom workspace skill."""
    SkillService(db).delete_skill(tenant=tenant, skill_id=skill_id)
    return ApiResponse(success=True, data={"id": str(skill_id), "status": "deleted"})
