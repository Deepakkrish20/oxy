"""Request and response contracts for OpenAPI, MCP, and GraphQL Action Integrations."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

IntegrationKind = Literal["mcp", "openapi", "graphql"]
IntegrationAuthType = Literal["none", "bearer", "api_key_header", "oauth_user"]


class DiscoveredToolDescriptor(BaseModel):
    """Normalized operation or MCP tool discovered from an integration."""

    name: str
    method: str = "MCP"
    path: str = ""
    description: str = ""


class IntegrationCreateRequest(BaseModel):
    """Create a tenant-scoped MCP server, OpenAPI tool spec, or GraphQL integration."""

    name: str = Field(..., min_length=1, max_length=255)
    kind: IntegrationKind = "mcp"
    description: str = Field(default="", max_length=1000)
    endpoint_url: str = Field(..., min_length=4, max_length=2048)
    auth_type: IntegrationAuthType = "none"
    auth_header_name: str | None = Field(default=None, max_length=120)
    auth_secret: str | None = Field(default=None, max_length=2048)
    openapi_spec_json: dict[str, Any] | None = None
    is_public: bool = True
    is_enabled: bool = True


class IntegrationUpdateRequest(BaseModel):
    """Partially update an action integration's endpoint, auth, OpenAPI spec, or visibility."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    kind: IntegrationKind | None = None
    description: str | None = Field(default=None, max_length=1000)
    endpoint_url: str | None = Field(default=None, min_length=4, max_length=2048)
    auth_type: IntegrationAuthType | None = None
    auth_header_name: str | None = Field(default=None, max_length=120)
    auth_secret: str | None = Field(default=None, max_length=2048)
    openapi_spec_json: dict[str, Any] | None = None
    is_public: bool | None = None
    is_enabled: bool | None = None


class IntegrationProbeRequest(BaseModel):
    """Ad-hoc connectivity and tool-discovery preview request before saving."""

    kind: IntegrationKind = "mcp"
    endpoint_url: str = Field(..., min_length=4, max_length=2048)
    auth_type: IntegrationAuthType = "none"
    auth_header_name: str | None = Field(default=None, max_length=120)
    auth_secret: str | None = Field(default=None, max_length=2048)
    openapi_spec_json: dict[str, Any] | None = None


class IntegrationProbeResponse(BaseModel):
    """Probe outcome paired with discovered OpenAPI/MCP tool descriptors."""

    reachable: bool
    status: str
    message: str
    discovered_tools: list[DiscoveredToolDescriptor] = Field(default_factory=list)


class IntegrationSummary(BaseModel):
    """Sanitized representation of a saved Action / MCP integration."""

    id: UUID
    name: str
    kind: IntegrationKind
    description: str
    endpoint_url: str
    auth_type: IntegrationAuthType
    auth_header_name: str | None = None
    has_secret: bool = False
    masked_secret: str | None = None
    openapi_spec_json: dict[str, Any] | None = None
    discovered_tools: list[DiscoveredToolDescriptor] = Field(default_factory=list)
    is_public: bool = True
    is_enabled: bool = True
    last_probe_status: str | None = None
    last_probe_error: str | None = None
    last_probe_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
