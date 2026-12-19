"""Common API request/response envelopes, pagination, error schemas, and health payloads."""

from typing import Any

from pydantic import BaseModel, Field


class ApiResponse[DataT](BaseModel):
    """Consistent success envelope for all v1 endpoints."""

    success: bool = True
    data: DataT
    message: str | None = None


class ErrorDetail(BaseModel):
    """Structured error payload included in all non-2xx responses."""

    code: str = Field(..., examples=["VALIDATION_ERROR"])
    message: str = Field(..., examples=["Request validation failed."])
    details: Any = None


class ErrorResponse(BaseModel):
    """Consistent error envelope documented across all OpenAPI endpoints."""

    success: bool = False
    error: ErrorDetail
    request_id: str | None = None


class PaginationParams(BaseModel):
    """Standard limit/offset pagination query parameters."""

    limit: int = Field(default=20, ge=1, le=100, description="Maximum items per page")
    offset: int = Field(default=0, ge=0, description="Zero-based record offset")


class PaginatedResponse[ItemT](BaseModel):
    """Standard paginated collection container wrapped inside ApiResponse."""

    items: list[ItemT]
    total: int = Field(..., ge=0)
    limit: int = Field(..., ge=1)
    offset: int = Field(..., ge=0)


class DependencyHealth(BaseModel):
    """Health details for a single backing infrastructure service."""

    status: str
    details: dict[str, Any] = Field(default_factory=dict)


class HealthStatusData(BaseModel):
    """Aggregated backend and infrastructure health payload."""

    service: str
    version: str
    environment: str
    dependencies: dict[str, DependencyHealth]
    llm_providers: dict[str, Any] = Field(default_factory=dict)
