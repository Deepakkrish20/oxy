"""Schemas for workspace-wide LLM role assignments, Web Search config, and Chat Preferences."""

from typing import Literal

from pydantic import BaseModel, Field

SearchProviderType = Literal["none", "duckduckgo", "exa", "tavily", "serper", "brave"]
ImageGenProviderType = Literal[
    "none", "openai", "openai_compatible", "automatic1111", "pollinations"
]


class ModelRoleConfig(BaseModel):
    """Task-specific model assignments and chat override controls."""

    default_provider: str | None = None
    default_model: str | None = None
    auto_mode: bool = False
    reasoning_override_enabled: bool = True
    temperature_override_enabled: bool = True
    chat_naming_model: str | None = None
    search_decision_model: str | None = None
    contextual_rag_model: str | None = None
    vision_model: str | None = None
    memory_model: str | None = None
    auto_approval_model: str | None = None


class WebSearchConfigResponse(BaseModel):
    """Sanitized organization web search configuration."""

    web_search_enabled: bool = False
    active_provider: SearchProviderType = "none"
    content_crawler: Literal["built_in", "exa", "tavily", "firecrawl"] = "built_in"
    has_exa_api_key: bool = False
    masked_exa_api_key: str | None = None
    has_tavily_api_key: bool = False
    masked_tavily_api_key: str | None = None
    has_serper_api_key: bool = False
    masked_serper_api_key: str | None = None
    has_brave_api_key: bool = False
    masked_brave_api_key: str | None = None
    has_firecrawl_api_key: bool = False
    masked_firecrawl_api_key: str | None = None
    allowed_domains: list[str] = Field(default_factory=list)
    blocked_domains: list[str] = Field(default_factory=list)


class WebSearchConfigUpdate(BaseModel):
    """Partial update for workspace web search provider credentials and domain policy."""

    web_search_enabled: bool | None = None
    active_provider: SearchProviderType | None = None
    content_crawler: Literal["built_in", "exa", "tavily", "firecrawl"] | None = None
    exa_api_key: str | None = Field(default=None, max_length=512)
    tavily_api_key: str | None = Field(default=None, max_length=512)
    serper_api_key: str | None = Field(default=None, max_length=512)
    brave_api_key: str | None = Field(default=None, max_length=512)
    firecrawl_api_key: str | None = Field(default=None, max_length=512)
    allowed_domains: list[str] | None = None
    blocked_domains: list[str] | None = None


class ChatPreferencesConfig(BaseModel):
    """Organization-wide chat defaults, attachment limits, and retention policy."""

    default_stream_enabled: bool = True
    default_allow_general_fallback: bool = True
    show_citations_expanded: bool = False
    show_run_steps: bool = True
    default_system_prompt: str = ""
    user_file_max_upload_size_mb: int = Field(default=25, ge=1, le=500)
    file_token_count_threshold_k: int = Field(default=64, ge=4, le=512)
    retention_days: int = Field(default=0, ge=0, le=3650)
    starter_prompts: list[str] = Field(default_factory=list)


class WorkspaceSettingsResponse(BaseModel):
    """Complete admin workspace settings bundle."""

    models: ModelRoleConfig
    web_search: WebSearchConfigResponse
    chat_preferences: ChatPreferencesConfig


class WorkspaceSettingsUpdateRequest(BaseModel):
    """Partial patch across model roles, web search, and chat preferences."""

    models: ModelRoleConfig | None = None
    web_search: WebSearchConfigUpdate | None = None
    chat_preferences: ChatPreferencesConfig | None = None


class WorkspaceBrandingConfig(BaseModel):
    """Organization-wide branding, greeting copy, and primary accent preset."""

    workspace_name: str = Field(default="CUBE", min_length=1, max_length=60)
    greeting_text: str = Field(
        default="How can I help your team today?", min_length=1, max_length=200
    )
    accent_preset: Literal["cobalt", "indigo", "emerald", "amber", "rose"] = "cobalt"
    logo_badge_text: str = Field(default="CUBE", min_length=1, max_length=16)


class PublicWorkspaceConfigResponse(BaseModel):
    """Safe workspace UI configuration exposed to any signed-in member."""

    auto_mode: bool = False
    reasoning_override_enabled: bool = True
    temperature_override_enabled: bool = True
    default_stream_enabled: bool = True
    default_allow_general_fallback: bool = True
    web_search_enabled: bool = False
    active_web_search_provider: SearchProviderType = "none"
    image_generation_enabled: bool = False
    user_file_max_upload_size_mb: int = 25
    branding: WorkspaceBrandingConfig = Field(default_factory=WorkspaceBrandingConfig)


class IndexSettingsConfig(BaseModel):
    """Vector chunking, retrieval weighting, quantization, and embedding rate-limit settings."""

    chunk_size_chars: int = Field(default=1000, ge=200, le=4000)
    chunk_overlap_chars: int = Field(default=200, ge=0, le=1000)
    vector_quantization: Literal["none", "fp16", "int8"] = "none"
    multipass_indexing: bool = False
    contextual_rag_enabled: bool = False
    image_captioning_enabled: bool = False
    hybrid_alpha: float = Field(default=0.7, ge=0.0, le=1.0)
    use_reranker_default: bool = True
    embedding_rate_limit_rpm: int = Field(default=0, ge=0, le=10000)


class IndexSettingsTelemetry(BaseModel):
    """Live runtime and pgvector telemetry paired with Index Settings."""

    embedding_provider: str
    embedding_model: str
    embedding_dimensions: int
    total_documents: int = 0
    indexed_documents: int = 0
    pending_documents: int = 0
    failed_documents: int = 0
    hidden_documents: int = 0
    total_chunks: int = 0


class IndexSettingsResponse(BaseModel):
    """Admin Index Settings bundle combining configuration and live vector telemetry."""

    config: IndexSettingsConfig
    telemetry: IndexSettingsTelemetry


class IndexSettingsUpdateRequest(BaseModel):
    """Update workspace-wide Index Settings."""

    config: IndexSettingsConfig


class WebSearchTestRequest(BaseModel):
    """Payload to validate a web search provider configuration."""

    provider: SearchProviderType
    api_key: str | None = Field(default=None, max_length=512)
    query: str = Field(default="enterprise knowledge management", min_length=1, max_length=200)


class WebSearchTestResponse(BaseModel):
    """Result of testing web search connectivity."""

    healthy: bool
    provider: str
    message: str


class ImageGenerationConfigResponse(BaseModel):
    """Sanitized organization image generation configuration."""

    enabled: bool = False
    provider: ImageGenProviderType = "none"
    model: str = "dall-e-3"
    base_url: str = ""
    default_size: Literal["1024x1024", "1024x1792", "1792x1024"] = "1024x1024"
    has_api_key: bool = False
    masked_api_key: str | None = None


class ImageGenerationConfigUpdate(BaseModel):
    """Partial update for workspace image generation configuration."""

    enabled: bool | None = None
    provider: ImageGenProviderType | None = None
    model: str | None = Field(default=None, max_length=120)
    base_url: str | None = Field(default=None, max_length=512)
    default_size: Literal["1024x1024", "1024x1792", "1792x1024"] | None = None
    api_key: str | None = Field(default=None, max_length=512)


class ImageGenTestRequest(BaseModel):
    """Validate image generation provider connectivity."""

    provider: ImageGenProviderType
    base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=512)


class ImageGenTestResponse(BaseModel):
    """Connectivity check result for image generation."""

    healthy: bool
    provider: str
    message: str
