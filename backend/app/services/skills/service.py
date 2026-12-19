"""Service managing custom workspace Slash Skills and SKILL.md frontmatter parsing."""

import re
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.db.models import Skill
from app.schemas.skills import (
    SkillCreateRequest,
    SkillMarkdownImportRequest,
    SkillSummary,
    SkillUpdateRequest,
)
from app.services.chat.skills import BUILTIN_SKILLS

_SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def normalize_skill_slug(raw_slug: str) -> str:
    """Normalize '/my-skill' or 'My Skill' into clean slash slug."""
    cleaned = raw_slug.strip().lstrip("/").lower()
    cleaned = re.sub(r"[\s_]+", "-", cleaned)
    cleaned = re.sub(r"[^a-z0-9-]", "", cleaned).strip("-")
    if not cleaned or not _SLUG_RE.match(cleaned):
        raise BadRequestException(
            "Skill slash slug must contain letters, numbers, or hyphens (e.g. 'code-review')."
        )
    return cleaned[:80]


def parse_skill_markdown_frontmatter(raw_markdown: str) -> tuple[dict[str, str], str]:
    """Extract simple YAML-style frontmatter metadata and markdown instructions body."""
    text = raw_markdown.strip()
    meta: dict[str, str] = {}
    body = text

    if text.startswith("---"):
        parts = text.split("---", 2)
        if len(parts) == 3:
            header_lines = parts[1].strip().splitlines()
            for line in header_lines:
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip().lower()] = v.strip().strip('"').strip("'")
            body = parts[2].strip()

    if not body:
        raise BadRequestException("SKILL.md must include non-empty markdown instructions.")
    return meta, body


class SkillService:
    """Tenant-scoped CRUD for Slash Skills merged cleanly with built-in skills."""

    def __init__(self, db: Session) -> None:
        self._db = db

    @staticmethod
    def _to_summary(row: Skill) -> SkillSummary:
        return SkillSummary(
            id=str(row.id),
            slug=row.slug,
            name=row.name,
            description=row.description or "",
            instructions_markdown=row.instructions_markdown,
            category="Workspace Skill",
            is_builtin=False,
            is_public=row.is_public,
            is_enabled=row.is_enabled,
            created_by_user_id=row.created_by_user_id,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def list_skills(
        self,
        tenant: TenantContext,
        include_builtin: bool = True,
        enabled_only: bool = False,
    ) -> list[SkillSummary]:
        """Return custom organization skills alongside optional built-in skills."""
        stmt = (
            select(Skill)
            .where(Skill.organization_id == tenant.organization_id)
            .order_by(Skill.created_at.desc())
        )
        if enabled_only:
            stmt = stmt.where(Skill.is_enabled.is_(True))

        custom_rows = list(self._db.execute(stmt).scalars().all())
        items = [self._to_summary(row) for row in custom_rows]
        custom_slugs = {item.slug for item in items}

        if include_builtin:
            for builtin in BUILTIN_SKILLS:
                if builtin.slug in custom_slugs:
                    continue
                items.append(
                    SkillSummary(
                        id=f"builtin:{builtin.slug}",
                        slug=builtin.slug,
                        name=builtin.name,
                        description=builtin.description,
                        instructions_markdown=builtin.prompt_prefix,
                        category=builtin.category,
                        is_builtin=True,
                        is_public=True,
                        is_enabled=True,
                    )
                )
        return items

    def resolve_prompt_for_slug(self, organization_id: UUID, slug: str) -> str | None:
        """Resolve enabled custom skill instructions by slug, returning None if absent."""
        clean = slug.strip().lstrip("/").lower()
        row = self._db.execute(
            select(Skill).where(
                Skill.organization_id == organization_id,
                func.lower(Skill.slug) == clean,
                Skill.is_enabled.is_(True),
            )
        ).scalar_one_or_none()
        if row is None:
            return None
        return f"[Skill: /{row.slug} — {row.name}]\n{row.instructions_markdown}"

    def resolve_prompts_by_ids(self, organization_id: UUID, skill_ids: list[str]) -> list[str]:
        """Load enabled custom/built-in skill prompt blocks assigned to an agent."""
        if not skill_ids:
            return []
        prompts: list[str] = []
        builtin_map = {f"builtin:{b.slug}": b for b in BUILTIN_SKILLS}
        uuid_ids: list[UUID] = []

        for sid in skill_ids:
            if sid in builtin_map:
                b = builtin_map[sid]
                prompts.append(b.prompt_prefix)
            else:
                try:
                    uuid_ids.append(UUID(str(sid)))
                except ValueError:
                    continue

        if uuid_ids:
            rows = (
                self._db.execute(
                    select(Skill).where(
                        Skill.organization_id == organization_id,
                        Skill.id.in_(uuid_ids),
                        Skill.is_enabled.is_(True),
                    )
                )
                .scalars()
                .all()
            )
            by_id = {str(r.id): r for r in rows}
            for sid in skill_ids:
                row = by_id.get(str(sid))
                if row is not None:
                    prompts.append(
                        f"[Skill: /{row.slug} — {row.name}]\n{row.instructions_markdown}"
                    )
        return prompts

    def create_skill(self, tenant: TenantContext, payload: SkillCreateRequest) -> SkillSummary:
        """Create a new custom slash skill within organization scope."""
        slug = normalize_skill_slug(payload.slug)
        conflict = self._db.execute(
            select(Skill.id).where(
                Skill.organization_id == tenant.organization_id,
                func.lower(Skill.slug) == slug,
            )
        ).scalar_one_or_none()
        if conflict is not None:
            raise ConflictException(f"Slash skill '/{slug}' already exists in this workspace.")

        row = Skill(
            organization_id=tenant.organization_id,
            name=payload.name.strip(),
            slug=slug,
            description=payload.description.strip(),
            instructions_markdown=payload.instructions_markdown.strip(),
            is_public=payload.is_public,
            is_enabled=payload.is_enabled,
            created_by_user_id=tenant.user_id,
        )
        self._db.add(row)
        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)

    def import_markdown(
        self, tenant: TenantContext, payload: SkillMarkdownImportRequest
    ) -> SkillSummary:
        """Parse frontmatter + markdown instructions from SKILL.md and persist."""
        meta, body = parse_skill_markdown_frontmatter(payload.markdown_content)
        name = meta.get("name") or "Imported Skill"
        raw_slug = meta.get("slug") or meta.get("command") or name
        description = meta.get("description") or ""
        return self.create_skill(
            tenant,
            SkillCreateRequest(
                name=name,
                slug=raw_slug,
                description=description,
                instructions_markdown=body,
                is_public=payload.is_public,
                is_enabled=True,
            ),
        )

    def update_skill(
        self, tenant: TenantContext, skill_id: UUID, payload: SkillUpdateRequest
    ) -> SkillSummary:
        """Update an existing custom slash skill."""
        row = self._db.execute(
            select(Skill).where(
                Skill.organization_id == tenant.organization_id,
                Skill.id == skill_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Custom skill not found.")

        if payload.name is not None:
            row.name = payload.name.strip()
        if payload.slug is not None:
            next_slug = normalize_skill_slug(payload.slug)
            conflict = self._db.execute(
                select(Skill.id).where(
                    Skill.organization_id == tenant.organization_id,
                    func.lower(Skill.slug) == next_slug,
                    Skill.id != row.id,
                )
            ).scalar_one_or_none()
            if conflict is not None:
                raise ConflictException(f"Slash skill '/{next_slug}' already exists.")
            row.slug = next_slug
        if payload.description is not None:
            row.description = payload.description.strip()
        if payload.instructions_markdown is not None:
            row.instructions_markdown = payload.instructions_markdown.strip()
        if payload.is_public is not None:
            row.is_public = payload.is_public
        if payload.is_enabled is not None:
            row.is_enabled = payload.is_enabled

        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)

    def delete_skill(self, tenant: TenantContext, skill_id: UUID) -> None:
        """Delete a custom workspace skill."""
        row = self._db.execute(
            select(Skill).where(
                Skill.organization_id == tenant.organization_id,
                Skill.id == skill_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Custom skill not found.")
        self._db.delete(row)
        self._db.commit()
