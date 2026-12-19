"""Request and response contracts for Slash Skills (/customize/skills & /admin/skills)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class SkillCreateRequest(BaseModel):
    """Create a custom slash-command skill with markdown instructions."""

    name: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=1, max_length=80)
    description: str = Field(default="", max_length=1000)
    instructions_markdown: str = Field(..., min_length=1, max_length=20000)
    is_public: bool = True
    is_enabled: bool = True


class SkillUpdateRequest(BaseModel):
    """Partially update an existing custom skill."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    slug: str | None = Field(default=None, min_length=1, max_length=80)
    description: str | None = Field(default=None, max_length=1000)
    instructions_markdown: str | None = Field(default=None, min_length=1, max_length=20000)
    is_public: bool | None = None
    is_enabled: bool | None = None


class SkillMarkdownImportRequest(BaseModel):
    """Parse and create a skill from an Onyx-compatible SKILL.md document."""

    markdown_content: str = Field(..., min_length=1, max_length=25000)
    is_public: bool = True


class SkillSummary(BaseModel):
    """Serialized skill definition (both workspace custom and built-in)."""

    id: str
    slug: str
    name: str
    description: str
    instructions_markdown: str
    category: str = "Workspace Skill"
    is_builtin: bool = False
    is_public: bool = True
    is_enabled: bool = True
    created_by_user_id: UUID | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
