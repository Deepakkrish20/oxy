"""Service for Action & MCP Integrations: OpenAPI parsing, encrypted secrets, and probing."""

import ipaddress
from datetime import UTC, datetime
from typing import Any
from urllib.parse import urlparse
from uuid import UUID

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.core.security import decrypt_secret, encrypt_secret, mask_secret
from app.db.models import ActionIntegration
from app.schemas.integrations import (
    DiscoveredToolDescriptor,
    IntegrationCreateRequest,
    IntegrationProbeRequest,
    IntegrationProbeResponse,
    IntegrationSummary,
    IntegrationUpdateRequest,
)

_HTTP_METHODS = ("get", "post", "put", "patch", "delete")


def _validate_endpoint_url(raw_url: str) -> str:
    cleaned = raw_url.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise BadRequestException("Endpoint URL must be a valid http:// or https:// URL.")
    host = parsed.hostname.lower()
    if host in {"169.254.169.254", "metadata.google.internal"}:
        raise BadRequestException("Cloud instance metadata URLs are blocked.")
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_link_local:
            raise BadRequestException("Link-local IP addresses are blocked.")
    except ValueError:
        pass
    return cleaned


def extract_openapi_tools(spec: dict[str, Any] | None) -> list[DiscoveredToolDescriptor]:
    """Extract normalized operation descriptors from an OpenAPI/Swagger dict."""
    if not isinstance(spec, dict):
        return []
    paths = spec.get("paths")
    if not isinstance(paths, dict):
        return []

    tools: list[DiscoveredToolDescriptor] = []
    for path, path_item in paths.items():
        if not isinstance(path_item, dict):
            continue
        for method in _HTTP_METHODS:
            op = path_item.get(method)
            if not isinstance(op, dict):
                continue
            op_id = str(
                op.get("operationId")
                or f"{method}_{str(path).strip('/').replace('/', '_') or 'root'}"
            )
            desc = str(op.get("summary") or op.get("description") or f"{method.upper()} {path}")
            tools.append(
                DiscoveredToolDescriptor(
                    name=op_id[:120],
                    method=method.upper(),
                    path=str(path),
                    description=desc[:400],
                )
            )
            if len(tools) >= 40:
                return tools
    return tools


def _build_auth_headers(
    auth_type: str, auth_header_name: str | None, secret: str | None
) -> dict[str, str]:
    headers: dict[str, str] = {}
    if not secret:
        return headers
    if auth_type == "bearer":
        headers["Authorization"] = f"Bearer {secret}"
    elif auth_type == "api_key_header":
        header = (auth_header_name or "X-API-Key").strip() or "X-API-Key"
        headers[header] = secret
    return headers


class IntegrationService:
    """Manages tenant-scoped MCP servers, OpenAPI REST specs, and GraphQL integrations."""

    def __init__(self, db: Session) -> None:
        self._db = db

    @staticmethod
    def _to_summary(row: ActionIntegration) -> IntegrationSummary:
        plain = decrypt_secret(row.credentials_encrypted)
        tools = [
            DiscoveredToolDescriptor(**item)
            for item in (row.discovered_tools_json or [])
            if isinstance(item, dict)
        ]
        return IntegrationSummary(
            id=row.id,
            name=row.name,
            kind=row.kind,  # type: ignore[arg-type]
            description=row.description or "",
            endpoint_url=row.endpoint_url,
            auth_type=row.auth_type,  # type: ignore[arg-type]
            auth_header_name=row.auth_header_name,
            has_secret=bool(plain),
            masked_secret=mask_secret(plain),
            openapi_spec_json=row.openapi_spec_json,
            discovered_tools=tools,
            is_public=row.is_public,
            is_enabled=row.is_enabled,
            last_probe_status=row.last_probe_status,
            last_probe_error=row.last_probe_error,
            last_probe_at=row.last_probe_at,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    def _get_entity(self, organization_id: UUID, integration_id: UUID) -> ActionIntegration:
        row = self._db.execute(
            select(ActionIntegration).where(
                ActionIntegration.organization_id == organization_id,
                ActionIntegration.id == integration_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Action integration not found.")
        return row

    def list_integrations(self, tenant: TenantContext) -> list[IntegrationSummary]:
        """List all configured MCP, OpenAPI, and GraphQL integrations for the org."""
        rows = list(
            self._db.execute(
                select(ActionIntegration)
                .where(ActionIntegration.organization_id == tenant.organization_id)
                .order_by(ActionIntegration.created_at.desc())
            )
            .scalars()
            .all()
        )
        return [self._to_summary(row) for row in rows]

    def create_integration(
        self, tenant: TenantContext, payload: IntegrationCreateRequest
    ) -> IntegrationSummary:
        """Create and persist a new Action or MCP integration with encrypted secret."""
        clean_name = payload.name.strip()
        conflict = self._db.execute(
            select(ActionIntegration.id).where(
                ActionIntegration.organization_id == tenant.organization_id,
                func.lower(ActionIntegration.name) == clean_name.lower(),
            )
        ).scalar_one_or_none()
        if conflict is not None:
            raise ConflictException(f"Integration '{clean_name}' already exists.")

        endpoint_url = _validate_endpoint_url(payload.endpoint_url)
        secret_clean = (payload.auth_secret or "").strip() or None
        discovered = extract_openapi_tools(payload.openapi_spec_json)

        row = ActionIntegration(
            organization_id=tenant.organization_id,
            name=clean_name,
            kind=payload.kind,
            description=payload.description.strip(),
            endpoint_url=endpoint_url,
            auth_type=payload.auth_type,
            auth_header_name=(payload.auth_header_name or "").strip() or None,
            credentials_encrypted=encrypt_secret(secret_clean) if secret_clean else None,
            openapi_spec_json=payload.openapi_spec_json,
            discovered_tools_json=[t.model_dump() for t in discovered],
            is_public=payload.is_public,
            is_enabled=payload.is_enabled,
            last_probe_status="parsed" if discovered else "configured",
            created_by_user_id=tenant.user_id,
        )
        self._db.add(row)
        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)

    def update_integration(
        self,
        tenant: TenantContext,
        integration_id: UUID,
        payload: IntegrationUpdateRequest,
    ) -> IntegrationSummary:
        """Update endpoint, credentials, OpenAPI spec, or enabled status cleanly."""
        row = self._get_entity(tenant.organization_id, integration_id)

        if payload.name is not None:
            clean_name = payload.name.strip()
            conflict = self._db.execute(
                select(ActionIntegration.id).where(
                    ActionIntegration.organization_id == tenant.organization_id,
                    func.lower(ActionIntegration.name) == clean_name.lower(),
                    ActionIntegration.id != row.id,
                )
            ).scalar_one_or_none()
            if conflict is not None:
                raise ConflictException(f"Integration '{clean_name}' already exists.")
            row.name = clean_name

        if payload.kind is not None:
            row.kind = payload.kind
        if payload.description is not None:
            row.description = payload.description.strip()
        if payload.endpoint_url is not None:
            row.endpoint_url = _validate_endpoint_url(payload.endpoint_url)
        if payload.auth_type is not None:
            row.auth_type = payload.auth_type
        if payload.auth_header_name is not None:
            row.auth_header_name = payload.auth_header_name.strip() or None
        if payload.auth_secret is not None:
            secret_clean = payload.auth_secret.strip()
            row.credentials_encrypted = encrypt_secret(secret_clean) if secret_clean else None
        if payload.openapi_spec_json is not None:
            row.openapi_spec_json = payload.openapi_spec_json
            discovered = extract_openapi_tools(payload.openapi_spec_json)
            row.discovered_tools_json = [t.model_dump() for t in discovered]
        if payload.is_public is not None:
            row.is_public = payload.is_public
        if payload.is_enabled is not None:
            row.is_enabled = payload.is_enabled

        self._db.commit()
        self._db.refresh(row)
        return self._to_summary(row)

    def delete_integration(self, tenant: TenantContext, integration_id: UUID) -> None:
        """Delete a configured integration within organization scope."""
        row = self._get_entity(tenant.organization_id, integration_id)
        self._db.delete(row)
        self._db.commit()

    async def probe_preview(self, payload: IntegrationProbeRequest) -> IntegrationProbeResponse:
        """Probe an OpenAPI, MCP, or GraphQL endpoint and extract discovered tool definitions."""
        endpoint_url = _validate_endpoint_url(payload.endpoint_url)
        inline_tools = extract_openapi_tools(payload.openapi_spec_json)
        if payload.kind == "openapi" and inline_tools:
            return IntegrationProbeResponse(
                reachable=True,
                status="parsed",
                message=f"Validated OpenAPI spec with {len(inline_tools)} operation(s).",
                discovered_tools=inline_tools,
            )

        headers = _build_auth_headers(
            payload.auth_type, payload.auth_header_name, payload.auth_secret
        )

        try:
            async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
                if payload.kind == "mcp":
                    headers["Content-Type"] = "application/json"
                    resp = await client.post(
                        endpoint_url,
                        headers=headers,
                        json={"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {}},
                    )
                    if resp.status_code < 400:
                        body = resp.json() if resp.content else {}
                        raw_tools = (
                            body.get("result", {}).get("tools", [])
                            if isinstance(body, dict)
                            else []
                        )
                        tools = [
                            DiscoveredToolDescriptor(
                                name=str(t.get("name", "mcp_tool")),
                                method="MCP",
                                path=endpoint_url,
                                description=str(t.get("description", ""))[:400],
                            )
                            for t in raw_tools
                            if isinstance(t, dict)
                        ]
                        return IntegrationProbeResponse(
                            reachable=True,
                            status="connected",
                            message=(
                                f"MCP endpoint responded (HTTP {resp.status_code}), "
                                f"discovered {len(tools)} tool(s)."
                            ),
                            discovered_tools=tools,
                        )
                    return IntegrationProbeResponse(
                        reachable=False,
                        status="error",
                        message=f"MCP server returned HTTP {resp.status_code}.",
                        discovered_tools=[],
                    )

                if payload.kind == "graphql":
                    headers["Content-Type"] = "application/json"
                    resp = await client.post(
                        endpoint_url,
                        headers=headers,
                        json={"query": "{ __schema { queryType { fields { name } } } }"},
                    )
                    if resp.status_code < 400:
                        data = resp.json() if resp.content else {}
                        fields = (
                            data.get("data", {})
                            .get("__schema", {})
                            .get("queryType", {})
                            .get("fields", [])
                            if isinstance(data, dict)
                            else []
                        )
                        tools = [
                            DiscoveredToolDescriptor(
                                name=str(f.get("name", "query")),
                                method="GRAPHQL",
                                path=endpoint_url,
                                description="GraphQL query field",
                            )
                            for f in (fields or [])[:30]
                            if isinstance(f, dict)
                        ]
                        return IntegrationProbeResponse(
                            reachable=True,
                            status="connected",
                            message=f"GraphQL introspection succeeded ({len(tools)} field(s)).",
                            discovered_tools=tools,
                        )
                    return IntegrationProbeResponse(
                        reachable=False,
                        status="error",
                        message=f"GraphQL endpoint returned HTTP {resp.status_code}.",
                        discovered_tools=[],
                    )

                resp = await client.get(endpoint_url, headers=headers)
                if resp.status_code < 400:
                    tools: list[DiscoveredToolDescriptor] = []
                    try:
                        maybe_spec = resp.json()
                        tools = extract_openapi_tools(maybe_spec)
                    except ValueError:
                        tools = []
                    msg = (
                        f"Discovered {len(tools)} OpenAPI operation(s)."
                        if tools
                        else f"Endpoint reachable (HTTP {resp.status_code})."
                    )
                    return IntegrationProbeResponse(
                        reachable=True,
                        status="connected",
                        message=msg,
                        discovered_tools=tools,
                    )
                return IntegrationProbeResponse(
                    reachable=False,
                    status="error",
                    message=f"Endpoint returned HTTP {resp.status_code}.",
                    discovered_tools=[],
                )
        except httpx.HTTPError as exc:
            return IntegrationProbeResponse(
                reachable=False,
                status="unreachable",
                message=f"Connection failed: {type(exc).__name__}",
                discovered_tools=inline_tools,
            )

    async def probe_saved(
        self, tenant: TenantContext, integration_id: UUID
    ) -> IntegrationProbeResponse:
        """Probe an existing saved integration and persist discovered tools & telemetry."""
        row = self._get_entity(tenant.organization_id, integration_id)
        secret = decrypt_secret(row.credentials_encrypted)
        result = await self.probe_preview(
            IntegrationProbeRequest(
                kind=row.kind,  # type: ignore[arg-type]
                endpoint_url=row.endpoint_url,
                auth_type=row.auth_type,  # type: ignore[arg-type]
                auth_header_name=row.auth_header_name,
                auth_secret=secret,
                openapi_spec_json=row.openapi_spec_json,
            )
        )
        row.last_probe_status = result.status
        row.last_probe_error = None if result.reachable else result.message
        row.last_probe_at = datetime.now(UTC)
        if result.discovered_tools:
            row.discovered_tools_json = [t.model_dump() for t in result.discovered_tools]
        self._db.commit()
        return result
