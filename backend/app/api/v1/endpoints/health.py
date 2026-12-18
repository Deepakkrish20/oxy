"""Application and backing dependency health-check endpoint."""

from fastapi import APIRouter, Depends

from app.api.dependencies import get_app_settings, get_llm_gateway, get_storage_service
from app.core.config import Settings
from app.db.session import check_database_health
from app.schemas.common import ApiResponse, DependencyHealth, HealthStatusData
from app.services.documents.storage import ObjectStorageInterface
from app.services.llm.gateway import LLMGateway
from app.utils import check_redis_health

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=ApiResponse[HealthStatusData])
async def health_check(
    settings: Settings = Depends(get_app_settings),
    storage: ObjectStorageInterface = Depends(get_storage_service),
    llm_gateway: LLMGateway = Depends(get_llm_gateway),
) -> ApiResponse[HealthStatusData]:
    """Report FastAPI service status along with real database, Redis, MinIO, and LLM health."""
    db_health = check_database_health()
    redis_health = check_redis_health()
    minio_health = storage.check_health()
    llm_health = await llm_gateway.check_providers_health()

    dependencies = {
        "database": DependencyHealth(
            status=db_health.get("status", "unhealthy"),
            details={k: v for k, v in db_health.items() if k != "status"},
        ),
        "redis": DependencyHealth(
            status=redis_health.get("status", "unhealthy"),
            details={k: v for k, v in redis_health.items() if k != "status"},
        ),
        "minio": DependencyHealth(
            status=minio_health.get("status", "unhealthy"),
            details={k: v for k, v in minio_health.items() if k != "status"},
        ),
    }

    all_healthy = all(dep.status == "healthy" for dep in dependencies.values())

    msg = "All services healthy" if all_healthy else "API up; one or more dependencies degraded"
    return ApiResponse(
        success=True,
        message=msg,
        data=HealthStatusData(
            service=settings.APP_NAME,
            version=settings.APP_VERSION,
            environment=settings.APP_ENV,
            dependencies=dependencies,
            llm_providers=llm_health,
        ),
    )
