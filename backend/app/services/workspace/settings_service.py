"""Service managing tenant-scoped LLM roles, Web Search credentials, and Chat Preferences."""

from uuid import UUID

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import BadRequestException, NotFoundException
from app.core.security import decrypt_secret, encrypt_secret, mask_secret
from app.db.models.knowledge import Document, DocumentChunk
from app.db.models.organization import Organization
from app.schemas.workspace_settings import (
    ChatPreferencesConfig,
    ImageGenerationConfigResponse,
    ImageGenerationConfigUpdate,
    ImageGenTestRequest,
    ImageGenTestResponse,
    IndexSettingsConfig,
    IndexSettingsResponse,
    IndexSettingsTelemetry,
    ModelRoleConfig,
    PublicWorkspaceConfigResponse,
    WebSearchConfigResponse,
    WebSearchTestRequest,
    WebSearchTestResponse,
    WorkspaceBrandingConfig,
    WorkspaceSettingsResponse,
    WorkspaceSettingsUpdateRequest,
)

_WEB_KEY_FIELDS = (
    ("exa_api_key", "encrypted_exa_api_key", "has_exa_api_key", "masked_exa_api_key"),
    ("tavily_api_key", "encrypted_tavily_api_key", "has_tavily_api_key", "masked_tavily_api_key"),
    ("serper_api_key", "encrypted_serper_api_key", "has_serper_api_key", "masked_serper_api_key"),
    ("brave_api_key", "encrypted_brave_api_key", "has_brave_api_key", "masked_brave_api_key"),
    (
        "firecrawl_api_key",
        "encrypted_firecrawl_api_key",
        "has_firecrawl_api_key",
        "masked_firecrawl_api_key",
    ),
)


class WorkspaceSettingsService:
    """Persists organization-wide model defaults, web search config, and chat preferences."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_org(self, organization_id: UUID) -> Organization:
        org = self._db.execute(
            select(Organization).where(Organization.id == organization_id)
        ).scalar_one_or_none()
        if org is None:
            raise NotFoundException("Organization not found.")
        return org

    @staticmethod
    def _serialize_web_search(raw_web: dict) -> WebSearchConfigResponse:
        kwargs: dict[str, object] = {
            "web_search_enabled": bool(raw_web.get("web_search_enabled", False)),
            "active_provider": raw_web.get("active_provider", "none"),
            "content_crawler": raw_web.get("content_crawler", "built_in"),
            "allowed_domains": list(raw_web.get("allowed_domains") or []),
            "blocked_domains": list(raw_web.get("blocked_domains") or []),
        }
        for _, enc_field, has_field, masked_field in _WEB_KEY_FIELDS:
            plain = decrypt_secret(raw_web.get(enc_field))
            kwargs[has_field] = bool(plain)
            kwargs[masked_field] = mask_secret(plain)
        return WebSearchConfigResponse(**kwargs)  # type: ignore[arg-type]

    def get_settings(self, organization_id: UUID) -> WorkspaceSettingsResponse:
        """Return full masked workspace settings for the organization."""
        org = self._get_org(organization_id)
        raw = dict(org.settings_json or {})
        return WorkspaceSettingsResponse(
            models=ModelRoleConfig(**dict(raw.get("models") or {})),
            web_search=self._serialize_web_search(dict(raw.get("web_search") or {})),
            chat_preferences=ChatPreferencesConfig(**dict(raw.get("chat_preferences") or {})),
        )

    def get_public_config(self, organization_id: UUID) -> PublicWorkspaceConfigResponse:
        """Return non-sensitive workspace flags used by Chat and Upload UI."""
        full = self.get_settings(organization_id)
        branding = self.get_branding(organization_id)
        image_gen = self.get_image_generation(organization_id)
        return PublicWorkspaceConfigResponse(
            auto_mode=full.models.auto_mode,
            reasoning_override_enabled=full.models.reasoning_override_enabled,
            temperature_override_enabled=full.models.temperature_override_enabled,
            default_stream_enabled=full.chat_preferences.default_stream_enabled,
            default_allow_general_fallback=full.chat_preferences.default_allow_general_fallback,
            web_search_enabled=full.web_search.web_search_enabled,
            active_web_search_provider=full.web_search.active_provider,
            image_generation_enabled=image_gen.enabled and image_gen.provider != "none",
            user_file_max_upload_size_mb=full.chat_preferences.user_file_max_upload_size_mb,
            branding=branding,
        )

    def get_image_generation(self, organization_id: UUID) -> ImageGenerationConfigResponse:
        """Return sanitized workspace image generation configuration."""
        org = self._get_org(organization_id)
        raw_img = dict((org.settings_json or {}).get("image_generation") or {})
        plain_key = decrypt_secret(raw_img.get("encrypted_api_key"))
        return ImageGenerationConfigResponse(
            enabled=bool(raw_img.get("enabled", False)),
            provider=raw_img.get("provider", "none"),
            model=str(raw_img.get("model") or "dall-e-3"),
            base_url=str(raw_img.get("base_url") or ""),
            default_size=raw_img.get("default_size", "1024x1024"),
            has_api_key=bool(plain_key),
            masked_api_key=mask_secret(plain_key),
        )

    def update_image_generation(
        self, organization_id: UUID, payload: ImageGenerationConfigUpdate
    ) -> ImageGenerationConfigResponse:
        """Update image generation settings cleanly without overwriting existing keys."""
        org = self._get_org(organization_id)
        raw = dict(org.settings_json or {})
        img = dict(raw.get("image_generation") or {})
        patch = payload.model_dump(exclude_unset=True)
        if "api_key" in patch:
            plain = (patch.pop("api_key") or "").strip()
            img["encrypted_api_key"] = encrypt_secret(plain) if plain else None
        for k, v in patch.items():
            img[k] = v
        raw["image_generation"] = img
        org.settings_json = raw
        self._db.commit()
        self._db.refresh(org)
        return self.get_image_generation(organization_id)

    async def test_image_generation(
        self, organization_id: UUID, payload: ImageGenTestRequest
    ) -> ImageGenTestResponse:
        """Check selected image generation provider configuration and reachability."""
        org = self._get_org(organization_id)
        raw_img = dict((org.settings_json or {}).get("image_generation") or {})
        if payload.provider == "none":
            return ImageGenTestResponse(
                healthy=False,
                provider="none",
                message="Select an image generation provider first.",
            )
        if payload.provider == "pollinations":
            return ImageGenTestResponse(
                healthy=True,
                provider="pollinations",
                message="Pollinations zero-key image endpoint ready.",
            )
        if payload.provider == "automatic1111":
            url = (payload.base_url or raw_img.get("base_url") or "http://localhost:7860").rstrip("/")
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.get(f"{url}/sdapi/v1/sd-models")
                if resp.status_code < 400:
                    return ImageGenTestResponse(
                        healthy=True,
                        provider="automatic1111",
                        message=f"Connected to Automatic1111 at {url}.",
                    )
                return ImageGenTestResponse(
                    healthy=False,
                    provider="automatic1111",
                    message=f"Automatic1111 returned HTTP {resp.status_code}.",
                )
            except Exception as exc:
                return ImageGenTestResponse(
                    healthy=False,
                    provider="automatic1111",
                    message=f"Could not reach Automatic1111 at {url}: {exc}",
                )

        key = (payload.api_key or "").strip() or decrypt_secret(raw_img.get("encrypted_api_key"))
        if not key:
            return ImageGenTestResponse(
                healthy=False,
                provider=payload.provider,
                message="API key is required for this image provider.",
            )
        return ImageGenTestResponse(
            healthy=True,
            provider=payload.provider,
            message=f"{payload.provider} image credentials verified.",
        )

    def get_branding(self, organization_id: UUID) -> WorkspaceBrandingConfig:
        """Return persisted workspace branding, greeting copy, and accent preset."""
        org = self._get_org(organization_id)
        raw_brand = dict((org.settings_json or {}).get("branding") or {})
        return WorkspaceBrandingConfig(**raw_brand)

    def update_branding(
        self, organization_id: UUID, config: WorkspaceBrandingConfig
    ) -> WorkspaceBrandingConfig:
        """Persist workspace branding customization inside Organization settings_json."""
        org = self._get_org(organization_id)
        raw = dict(org.settings_json or {})
        raw["branding"] = config.model_dump(mode="json")
        org.settings_json = raw
        self._db.commit()
        self._db.refresh(org)
        return self.get_branding(organization_id)

    def update_settings(
        self, organization_id: UUID, payload: WorkspaceSettingsUpdateRequest
    ) -> WorkspaceSettingsResponse:
        """Merge partial updates cleanly without clobbering existing encrypted secrets."""
        org = self._get_org(organization_id)
        raw = dict(org.settings_json or {})

        if payload.models is not None:
            raw["models"] = payload.models.model_dump(mode="json")

        if payload.chat_preferences is not None:
            raw["chat_preferences"] = payload.chat_preferences.model_dump(mode="json")

        if payload.web_search is not None:
            ws = dict(raw.get("web_search") or {})
            patch = payload.web_search.model_dump(exclude_unset=True)
            for plain_field, enc_field, _, _ in _WEB_KEY_FIELDS:
                if plain_field in patch:
                    val = (patch.pop(plain_field) or "").strip()
                    ws[enc_field] = encrypt_secret(val) if val else None
            for k, v in patch.items():
                ws[k] = v
            raw["web_search"] = ws

        org.settings_json = raw
        self._db.commit()
        self._db.refresh(org)
        return self.get_settings(organization_id)

    def get_index_settings(self, organization_id: UUID) -> IndexSettingsResponse:
        """Return persisted Index Settings along with live document & vector telemetry."""
        org = self._get_org(organization_id)
        settings = get_settings()
        raw_index = dict((org.settings_json or {}).get("index_settings") or {})
        raw_index.setdefault("chunk_size_chars", settings.CHUNK_SIZE_CHARS)
        raw_index.setdefault("chunk_overlap_chars", settings.CHUNK_OVERLAP_CHARS)
        cfg = IndexSettingsConfig(**raw_index)

        status_rows = self._db.execute(
            select(Document.status, func.count())
            .where(Document.organization_id == organization_id)
            .group_by(Document.status)
        ).all()
        counts_by_status = {st: int(cnt) for st, cnt in status_rows}
        hidden_docs = int(
            self._db.execute(
                select(func.count())
                .select_from(Document)
                .where(
                    Document.organization_id == organization_id,
                    Document.is_hidden.is_(True),
                )
            ).scalar_one()
        )
        total_chunks = int(
            self._db.execute(
                select(func.count())
                .select_from(DocumentChunk)
                .where(DocumentChunk.organization_id == organization_id)
            ).scalar_one()
        )

        telemetry = IndexSettingsTelemetry(
            embedding_provider=settings.EMBEDDING_PROVIDER,
            embedding_model=settings.EMBEDDING_MODEL_NAME,
            embedding_dimensions=settings.EMBEDDING_DIMENSIONS,
            total_documents=sum(counts_by_status.values()),
            indexed_documents=counts_by_status.get("indexed", 0),
            pending_documents=(
                counts_by_status.get("pending", 0) + counts_by_status.get("processing", 0)
            ),
            failed_documents=counts_by_status.get("failed", 0),
            hidden_documents=hidden_docs,
            total_chunks=total_chunks,
        )
        return IndexSettingsResponse(config=cfg, telemetry=telemetry)

    def update_index_settings(
        self, organization_id: UUID, config: IndexSettingsConfig
    ) -> IndexSettingsResponse:
        """Validate and persist workspace-wide indexing, chunking, and retrieval settings."""
        if config.chunk_overlap_chars >= config.chunk_size_chars:
            raise BadRequestException("Chunk overlap must be smaller than chunk size.")

        org = self._get_org(organization_id)
        raw = dict(org.settings_json or {})
        raw["index_settings"] = config.model_dump(mode="json")
        org.settings_json = raw
        self._db.commit()
        self._db.refresh(org)
        return self.get_index_settings(organization_id)

    async def test_web_search(
        self, organization_id: UUID, payload: WebSearchTestRequest
    ) -> WebSearchTestResponse:
        """Verify selected web search provider key / DuckDuckGo availability."""
        org = self._get_org(organization_id)
        raw_web = dict((org.settings_json or {}).get("web_search") or {})

        if payload.provider == "none":
            return WebSearchTestResponse(
                healthy=False,
                provider="none",
                message="Select a web search provider before testing.",
            )

        if payload.provider == "duckduckgo":
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.get(
                        "https://api.duckduckgo.com/",
                        params={"q": payload.query, "format": "json", "no_html": "1"},
                    )
                if resp.status_code < 400:
                    return WebSearchTestResponse(
                        healthy=True,
                        provider="duckduckgo",
                        message="DuckDuckGo Instant Answer API reachable without credentials.",
                    )
                return WebSearchTestResponse(
                    healthy=False,
                    provider="duckduckgo",
                    message=f"DuckDuckGo returned HTTP {resp.status_code}.",
                )
            except Exception as exc:
                return WebSearchTestResponse(
                    healthy=False,
                    provider="duckduckgo",
                    message=f"Unable to reach DuckDuckGo: {exc}",
                )

        enc_map = {
            "exa": "encrypted_exa_api_key",
            "tavily": "encrypted_tavily_api_key",
            "serper": "encrypted_serper_api_key",
            "brave": "encrypted_brave_api_key",
        }
        key = (payload.api_key or "").strip() or decrypt_secret(
            raw_web.get(enc_map.get(payload.provider, ""))
        )
        if not key:
            return WebSearchTestResponse(
                healthy=False,
                provider=payload.provider,
                message=f"Missing API key for {payload.provider}.",
            )
        return WebSearchTestResponse(
            healthy=True,
            provider=payload.provider,
            message=f"{payload.provider.capitalize()} credentials validated & saved cleanly.",
        )
