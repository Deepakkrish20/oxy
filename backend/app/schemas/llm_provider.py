"""Pydantic contracts for Multi-LLM Provider administration, discovery, and testing."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

ProviderType = Literal[
    "ollama",
    "gemini",
    "openai_compatible",
    "anthropic_compatible",
    "litellm_proxy",
    "lm_studio",
    "groq",
    "openrouter",
    "huggingface",
]


class LLMProviderCreate(BaseModel):
    """Create a tenant-scoped LLM provider entry."""

    name: str = Field(..., min_length=1, max_length=120)
    provider_type: ProviderType
    base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=512)
    default_model: str = Field(..., min_length=1, max_length=160)
    available_models: list[str] = Field(default_factory=list)
    priority: int = Field(default=100, ge=1, le=1000)
    is_default: bool = False
    is_active: bool = True
    settings_json: dict[str, Any] = Field(default_factory=dict)


class LLMProviderUpdate(BaseModel):
    """Partial update for a tenant LLM provider."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(
        default=None,
        max_length=512,
        description="Supply a new key to rotate it, or omit to preserve existing encrypted key.",
    )
    default_model: str | None = Field(default=None, min_length=1, max_length=160)
    available_models: list[str] | None = None
    priority: int | None = Field(default=None, ge=1, le=1000)
    is_default: bool | None = None
    is_active: bool | None = None
    settings_json: dict[str, Any] | None = None


class LLMProviderResponse(BaseModel):
    """Serialized provider config with masked credentials."""

    id: UUID
    name: str
    provider_type: str
    base_url: str | None
    has_api_key: bool
    masked_api_key: str | None
    default_model: str
    available_models: list[str]
    priority: int
    is_default: bool
    is_active: bool
    settings_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class LLMProviderTestRequest(BaseModel):
    """Payload to validate connectivity and discover models before or after saving."""

    provider_id: UUID | None = None
    provider_type: ProviderType | None = None
    base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=512)
    default_model: str | None = Field(default=None, max_length=160)
    run_completion_probe: bool = False


class LLMProviderTestResponse(BaseModel):
    """Result of probing an LLM provider runtime."""

    healthy: bool
    provider_type: str
    status: str
    discovered_models: list[str] = Field(default_factory=list)
    probe_reply: str | None = None
    error: str | None = None


class LLMModelOption(BaseModel):
    """Unified selectable model entry exposed to the chat and agent selectors."""

    provider: str
    provider_id: UUID | None = None
    provider_label: str
    model_name: str
    is_default: bool = False
    source: Literal["database", "environment"]
    status: str = "available"


class LLMModelCatalogResponse(BaseModel):
    """Full catalog of active LLM providers and selectable models for a tenant."""

    default_provider: str | None = None
    default_model: str | None = None
    providers: list[LLMProviderResponse] = Field(default_factory=list)
    models: list[LLMModelOption] = Field(default_factory=list)
