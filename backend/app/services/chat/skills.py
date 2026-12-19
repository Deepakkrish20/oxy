"""Built-in slash-command skills catalog for the CUBE chat composer."""

from dataclasses import dataclass


@dataclass(frozen=True)
class ChatSkillDefinition:
    """Declarative prompt enhancement triggered via /skill in the composer."""

    slug: str
    name: str
    description: str
    prompt_prefix: str
    category: str = "Writing & Analysis"


BUILTIN_SKILLS: tuple[ChatSkillDefinition, ...] = (
    ChatSkillDefinition(
        slug="summarize",
        name="Executive Summary",
        description="Distill documents or conversation context into tight bullets and key risks.",
        prompt_prefix=(
            "[Skill: Executive Summary] Provide a crisp executive summary with key takeaways, "
            "decisions, and action items."
        ),
        category="Synthesis",
    ),
    ChatSkillDefinition(
        slug="compare",
        name="Compare & Contrast",
        description="Build a structured Markdown comparison table highlighting differences.",
        prompt_prefix=(
            "[Skill: Compare & Contrast] Present similarities, trade-offs, and differences in a "
            "clear Markdown comparison table followed by a recommendation."
        ),
        category="Analysis",
    ),
    ChatSkillDefinition(
        slug="explain",
        name="Explain Simply",
        description="Break down complex technical or policy concepts step by step.",
        prompt_prefix=(
            "[Skill: Explain Simply] Explain clearly with concrete examples and minimal jargon."
        ),
        category="Learning",
    ),
    ChatSkillDefinition(
        slug="extract",
        name="Extract Structured Data",
        description="Pull structured fields, dates, owners, and metrics into clean lists/JSON.",
        prompt_prefix=(
            "[Skill: Extract Structured Data] Extract key entities, dates, owners, and figures "
            "in a clean structured format."
        ),
        category="Productivity",
    ),
    ChatSkillDefinition(
        slug="draft",
        name="Draft Communication",
        description="Draft a polished email, memo, or Slack update from workspace facts.",
        prompt_prefix=(
            "[Skill: Draft Communication] Write a clear, ready-to-send professional draft "
            "faithful to the retrieved facts."
        ),
        category="Writing",
    ),
    ChatSkillDefinition(
        slug="deep-dive",
        name="Deep Verification",
        description="Cross-check all supporting citations carefully and call out uncertainties.",
        prompt_prefix=(
            "[Skill: Deep Verification] Examine every detail across retrieved sources carefully, "
            "cite inline, and explicitly note any gaps."
        ),
        category="Analysis",
    ),
)

_SKILLS_BY_SLUG: dict[str, ChatSkillDefinition] = {s.slug: s for s in BUILTIN_SKILLS}


def get_skill_definition(slug: str | None) -> ChatSkillDefinition | None:
    """Resolve a built-in slash skill by slug."""
    if not slug:
        return None
    normalized = slug.strip().lstrip("/").lower()
    return _SKILLS_BY_SLUG.get(normalized)


def list_builtin_skills() -> list[ChatSkillDefinition]:
    """Return ordered built-in composer slash skills."""
    return list(BUILTIN_SKILLS)
