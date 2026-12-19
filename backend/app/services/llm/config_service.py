"""Tenant-scoped service for managing multi-LLM providers, tests, and gateway loading."""

import uuid

from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import ConflictException, NotFoundException
from app.core.security import decrypt_secret, encrypt_secret, mask_secret
from app.db.models.llm_provider import LLMProviderConfig
from app.db.repositories.llm_provider import LLMProviderRepository
from app.schemas.llm_provider import (
    LLMModelCatalogResponse,
    LLMModelOption,
    LLMProviderCreate,
    LLMProviderResponse,
    LLMProviderTestRequest,
    LLMProviderTestResponse,
    LLMProviderUpdate,
)
from app.services.llm.base import ChatMessage
from app.services.llm.factory import build_llm_provider_adapter
from app.services.llm.gateway import LLMGateway


class LLMProviderConfigService:
    """Manages persisted per-organization LLM providers, validation, and model discovery."""

    def __init__(self, db: Session, settings: Settings | None = None) -> None:
        self._db = db
        self._settings = settings or get_settings()
        self._repo = LLMProviderRepository(db)

    @staticmethod
    def _to_response(row: LLMProviderConfig) -> LLMProviderResponse:
        plaintext_key = decrypt_secret(row.encrypted_api_key)
        return LLMProviderResponse(
            id=row.id,
            name=row.name,
            provider_type=row.provider_type,
            base_url=row.base_url,
            has_api_key=bool(plaintext_key),
            masked_api_key=mask_secret(plaintext_key),
            default_model=row.default_model,
            available_models=list(row.available_models or []),
            priority=row.priority,
            is_default=row.is_default,
            is_active=row.is_active,
            settings_json=dict(row.settings_json or {}),
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def list_providers(self, organization_id: uuid.UUID) -> list[LLMProviderResponse]:
        """Return all persisted provider configs for this tenant."""
        return [self._to_response(row) for row in self._repo.list_by_org_ordered(organization_id)]

    def create_provider(
        self, organization_id: uuid.UUID, payload: LLMProviderCreate
    ) -> LLMProviderResponse:
        """Create a tenant LLM provider config with encrypted API key."""
        if self._repo.get_by_name(organization_id, payload.name.strip()) is not None:
            raise ConflictException(f"LLM provider '{payload.name}' already exists.")

        if payload.is_default:
            self._repo.clear_default_flag(organization_id)

        cleaned_extras = [m.strip() for m in payload.available_models if m.strip()]
        models = list(dict.fromkeys([payload.default_model.strip(), *cleaned_extras]))
        encrypted_key = encrypt_secret(payload.api_key.strip()) if payload.api_key else None

        entity = LLMProviderConfig(
            organization_id=organization_id,
            name=payload.name.strip(),
            provider_type=payload.provider_type,
            base_url=payload.base_url.strip() if payload.base_url else None,
            encrypted_api_key=encrypted_key,
            default_model=payload.default_model.strip(),
            available_models=models,
            priority=payload.priority,
            is_default=payload.is_default,
            is_active=payload.is_active,
            settings_json=payload.settings_json,
        )
        created = self._repo.create(entity)
        self._db.commit()
        self._db.refresh(created)
        return self._to_response(created)

    def update_provider(
        self,
        organization_id: uuid.UUID,
        provider_id: uuid.UUID,
        payload: LLMProviderUpdate,
    ) -> LLMProviderResponse:
        """Update an existing tenant LLM provider configuration."""
        row = self._repo.get_by_id(organization_id, provider_id)
        if row is None:
            raise NotFoundException("LLM provider configuration not found.")

        if payload.name is not None:
            clean_name = payload.name.strip()
            existing = self._repo.get_by_name(organization_id, clean_name)
            if existing is not None and existing.id != row.id:
                raise ConflictException(f"LLM provider '{clean_name}' already exists.")
            row.name = clean_name

        if payload.is_default is True:
            self._repo.clear_default_flag(organization_id)
            row.is_default = True
        elif payload.is_default is False:
            row.is_default = False

        if payload.base_url is not None:
            row.base_url = payload.base_url.strip() or None
        if payload.api_key is not None:
            stripped_key = payload.api_key.strip()
            row.encrypted_api_key = encrypt_secret(stripped_key) if stripped_key else None
        if payload.default_model is not None:
            row.default_model = payload.default_model.strip()
        if payload.available_models is not None:
            cleaned_extras = [m.strip() for m in payload.available_models if m.strip()]
            row.available_models = list(dict.fromkeys([row.default_model, *cleaned_extras]))
        elif row.default_model and row.default_model not in (row.available_models or []):
            row.available_models = [row.default_model, *(row.available_models or [])]

        if payload.priority is not None:
            row.priority = payload.priority
        if payload.is_active is not None:
            row.is_active = payload.is_active
        if payload.settings_json is not None:
            row.settings_json = payload.settings_json

        self._db.commit()
        self._db.refresh(row)
        return self._to_response(row)

    def delete_provider(self, organization_id: uuid.UUID, provider_id: uuid.UUID) -> None:
        """Delete a tenant LLM provider configuration."""
        row = self._repo.get_by_id(organization_id, provider_id)
        if row is None:
            raise NotFoundException("LLM provider configuration not found.")
        self._db.delete(row)
        self._db.commit()

    def build_gateway_for_organization(
        self,
        organization_id: uuid.UUID,
        base_gateway: LLMGateway | None = None,
    ) -> LLMGateway:
        """Build an isolated LLMGateway enriched with tenant-configured providers."""
        seed_gateway = base_gateway or LLMGateway(settings=self._settings)
        active_configs = self._repo.list_active_by_org(organization_id)
        if not active_configs:
            return seed_gateway

        gateway = LLMGateway(settings=self._settings)
        for existing_name in seed_gateway.list_available_providers():
            gateway.register_provider(seed_gateway.get_provider(existing_name))

        fallback_keys: list[str] = []
        default_key: str | None = None

        for cfg in active_configs:
            api_key = decrypt_secret(cfg.encrypted_api_key)
            adapter = build_llm_provider_adapter(
                cfg.provider_type,
                base_url=cfg.base_url,
                api_key=api_key,
                default_model=cfg.default_model,
                timeout_seconds=self._settings.LLM_TIMEOUT_SECONDS,
            )
            gateway.register_provider(adapter)
            fallback_keys.append(adapter.provider_name)
            if cfg.is_default and default_key is None:
                default_key = adapter.provider_name

        if default_key is None and fallback_keys:
            default_key = fallback_keys[0]

        if default_key:
            gateway.set_default_provider(default_key)
        for env_provider in gateway.list_available_providers():
            if env_provider not in fallback_keys:
                fallback_keys.append(env_provider)
        gateway.set_fallback_order(fallback_keys)
        return gateway

    async def test_provider(
        self,
        organization_id: uuid.UUID,
        payload: LLMProviderTestRequest,
    ) -> LLMProviderTestResponse:
        """Validate provider connectivity, discover models, and optionally run a short probe."""
        provider_type = payload.provider_type
        base_url = payload.base_url
        api_key = payload.api_key or ""
        default_model = payload.default_model

        if payload.provider_id is not None:
            row = self._repo.get_by_id(organization_id, payload.provider_id)
            if row is None:
                raise NotFoundException("LLM provider configuration not found.")
            provider_type = provider_type or row.provider_type  # type: ignore[assignment]
            base_url = base_url if base_url is not None else row.base_url
            if not api_key:
                api_key = decrypt_secret(row.encrypted_api_key)
            default_model = default_model or row.default_model

        if not provider_type:
            return LLMProviderTestResponse(
                healthy=False,
                provider_type="unknown",
                status="invalid",
                error="provider_type is required when testing an unsaved provider.",
            )

        adapter = build_llm_provider_adapter(
            provider_type,
            base_url=base_url,
            api_key=api_key,
            default_model=default_model,
            timeout_seconds=min(15.0, self._settings.LLM_TIMEOUT_SECONDS),
        )
        health = await adapter.check_health()
        discovered = await adapter.list_models()
        probe_reply: str | None = None
        error_msg: str | None = health.get("error")
        status_str = str(health.get("status", "unknown"))
        healthy = status_str in ("healthy", "configured")

        if payload.run_completion_probe:
            try:
                reply = await adapter.generate_chat_completion(
                    messages=[ChatMessage(role="user", content="Reply with 'OK'.")],
                    model=default_model or (discovered[0] if discovered else None),
                    temperature=0.0,
                    max_tokens=12,
                )
                probe_reply = reply.content.strip()
                healthy = True
                status_str = "healthy"
            except Exception as exc:
                healthy = False
                status_str = "unhealthy"
                error_msg = str(exc)

        return LLMProviderTestResponse(
            healthy=healthy,
            provider_type=provider_type,
            status=status_str,
            discovered_models=discovered,
            probe_reply=probe_reply,
            error=error_msg,
        )

    async def get_model_catalog(
        self,
        organization_id: uuid.UUID,
        base_gateway: LLMGateway | None = None,
    ) -> LLMModelCatalogResponse:
        """Return unified model catalog combining tenant DB providers and environment providers."""
        db_rows = self._repo.list_by_org_ordered(organization_id)
        provider_responses = [self._to_response(row) for row in db_rows]
        gateway = self.build_gateway_for_organization(organization_id, base_gateway=base_gateway)

        models: list[LLMModelOption] = []
        seen_pairs: set[tuple[str, str]] = set()
        default_provider: str | None = None
        default_model: str | None = None

        # 1. Tenant DB-configured active providers first
        for cfg in db_rows:
            if not cfg.is_active:
                continue
            adapter = build_llm_provider_adapter(
                cfg.provider_type,
                base_url=cfg.base_url,
                api_key=decrypt_secret(cfg.encrypted_api_key),
                default_model=cfg.default_model,
                timeout_seconds=min(5.0, self._settings.LLM_TIMEOUT_SECONDS),
            )
            discovered = await adapter.list_models()
            merged_models = list(
                dict.fromkeys([cfg.default_model, *(cfg.available_models or []), *discovered])
            )
            if cfg.is_default and default_provider is None:
                default_provider = cfg.provider_type
                default_model = cfg.default_model

            for m_name in merged_models:
                if not m_name or (cfg.provider_type, m_name) in seen_pairs:
                    continue
                seen_pairs.add((cfg.provider_type, m_name))
                models.append(
                    LLMModelOption(
                        provider=cfg.provider_type,
                        provider_id=cfg.id,
                        provider_label=cfg.name,
                        model_name=m_name,
                        is_default=bool(cfg.is_default and m_name == cfg.default_model),
                        source="database",
                        status="active",
                    )
                )

        # 2. Environment-configured providers (from .env or injected gateway)
        env_catalog = await gateway.discover_models()
        env_default = self._settings.OPTIONAL_AI_PROVIDER
        if default_provider is None and env_default != "none":
            default_provider = env_default
            if self._settings.OPTIONAL_MODEL_NAME:
                default_model = self._settings.OPTIONAL_MODEL_NAME

        for p_name, discovered in env_catalog.items():
            for m_name in discovered:
                if not m_name or (p_name, m_name) in seen_pairs:
                    continue
                seen_pairs.add((p_name, m_name))
                first_discovered = discovered[0] if discovered else None
                matches_model = default_model == m_name or (
                    default_model is None and m_name == first_discovered
                )
                is_env_def = bool(default_provider == p_name and matches_model)
                if is_env_def and default_model is None:
                    default_model = m_name
                models.append(
                    LLMModelOption(
                        provider=p_name,
                        provider_id=None,
                        provider_label=p_name.replace("_", " ").title(),
                        model_name=m_name,
                        is_default=is_env_def,
                        source="environment",
                        status="available",
                    )
                )

        return LLMModelCatalogResponse(
            default_provider=default_provider,
            default_model=default_model,
            providers=provider_responses,
            models=models,
        )
