"""API routes for User Projects, sidebar conversation folders, and project files."""

from uuid import UUID

from fastapi import APIRouter, Depends, File, UploadFile, status

from app.api.dependencies import (
    TenantContext,
    get_current_tenant_context,
    get_project_service,
)
from app.core.exceptions import BadRequestException
from app.schemas.chat import ConversationSummary
from app.schemas.common import ApiResponse
from app.schemas.projects import (
    ProjectAttachFileRequest,
    ProjectCreateRequest,
    ProjectDetailResponse,
    ProjectFileItem,
    ProjectReorderRequest,
    ProjectSummary,
    ProjectUpdateRequest,
)
from app.services.projects import ProjectService

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=ApiResponse[list[ProjectSummary]])
def list_projects(
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[list[ProjectSummary]]:
    """List workspace projects owned by the authenticated user."""
    items = project_service.list_projects(ctx)
    return ApiResponse(
        success=True,
        message=f"Found {len(items)} project(s)",
        data=items,
    )


@router.post(
    "",
    response_model=ApiResponse[ProjectDetailResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_project(
    payload: ProjectCreateRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectDetailResponse]:
    """Create a new workspace project folder."""
    detail = project_service.create_project(
        ctx,
        name=payload.name,
        description=payload.description,
        instructions=payload.instructions,
    )
    return ApiResponse(
        success=True,
        message="Project created",
        data=ProjectDetailResponse(**detail),
    )


@router.post("/reorder", response_model=ApiResponse[list[ProjectSummary]])
def reorder_projects(
    payload: ProjectReorderRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[list[ProjectSummary]]:
    """Persist display order for sidebar project folders."""
    items = project_service.reorder_projects(ctx, payload.project_ids)
    return ApiResponse(
        success=True,
        message="Project order updated",
        data=items,
    )


@router.get("/{project_id}", response_model=ApiResponse[ProjectDetailResponse])
def get_project_detail(
    project_id: UUID,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectDetailResponse]:
    """Retrieve a project's metadata, instructions, files, and conversations."""
    detail = project_service.get_project_detail(ctx, project_id)
    return ApiResponse(
        success=True,
        message="Project retrieved",
        data=ProjectDetailResponse(**detail),
    )


@router.patch("/{project_id}", response_model=ApiResponse[ProjectDetailResponse])
def update_project(
    project_id: UUID,
    payload: ProjectUpdateRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectDetailResponse]:
    """Update a project's name, description, or custom instructions."""
    detail = project_service.update_project(
        ctx,
        project_id,
        name=payload.name,
        description=payload.description,
        instructions=payload.instructions,
    )
    return ApiResponse(
        success=True,
        message="Project updated",
        data=ProjectDetailResponse(**detail),
    )


@router.delete("/{project_id}", response_model=ApiResponse[dict])
def delete_project(
    project_id: UUID,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[dict]:
    """Delete a project folder while keeping its conversations in Recents."""
    project_service.delete_project(ctx, project_id)
    return ApiResponse(
        success=True,
        message="Project deleted",
        data={"id": str(project_id), "deleted": True},
    )


@router.post(
    "/{project_id}/conversations/{conversation_id}",
    response_model=ApiResponse[ConversationSummary],
)
def move_conversation_into_project(
    project_id: UUID,
    conversation_id: UUID,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ConversationSummary]:
    """Assign an owned conversation to a project folder."""
    summary = project_service.move_conversation(
        ctx,
        project_id=project_id,
        conversation_id=conversation_id,
        assign=True,
    )
    return ApiResponse(
        success=True,
        message="Conversation moved to project",
        data=summary,
    )


@router.delete(
    "/{project_id}/conversations/{conversation_id}",
    response_model=ApiResponse[ConversationSummary],
)
def remove_conversation_from_project(
    project_id: UUID,
    conversation_id: UUID,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ConversationSummary]:
    """Detach a conversation from a project folder back to Recents."""
    summary = project_service.move_conversation(
        ctx,
        project_id=project_id,
        conversation_id=conversation_id,
        assign=False,
    )
    return ApiResponse(
        success=True,
        message="Conversation removed from project",
        data=summary,
    )


@router.post(
    "/{project_id}/files",
    response_model=ApiResponse[ProjectFileItem],
    status_code=status.HTTP_201_CREATED,
)
async def upload_project_file(
    project_id: UUID,
    file: UploadFile = File(...),
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectFileItem]:
    """Upload and index a file directly into a project."""
    raw_bytes = await file.read()
    if not raw_bytes:
        raise BadRequestException("Uploaded project file cannot be empty.")

    item = project_service.upload_project_file(
        ctx,
        project_id=project_id,
        filename=file.filename or "project-file.txt",
        content_type=file.content_type or "application/octet-stream",
        data=raw_bytes,
    )
    return ApiResponse(
        success=True,
        message="File uploaded to project",
        data=item,
    )


@router.post(
    "/{project_id}/files/attach",
    response_model=ApiResponse[ProjectFileItem],
    status_code=status.HTTP_201_CREATED,
)
def attach_existing_file_to_project(
    project_id: UUID,
    payload: ProjectAttachFileRequest,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[ProjectFileItem]:
    """Attach an existing workspace document to a project."""
    item = project_service.attach_existing_document(
        ctx,
        project_id=project_id,
        document_id=payload.document_id,
    )
    return ApiResponse(
        success=True,
        message="Document linked to project",
        data=item,
    )


@router.delete("/{project_id}/files/{document_id}", response_model=ApiResponse[dict])
def detach_project_file(
    project_id: UUID,
    document_id: UUID,
    ctx: TenantContext = Depends(get_current_tenant_context),
    project_service: ProjectService = Depends(get_project_service),
) -> ApiResponse[dict]:
    """Detach a document from a project."""
    project_service.detach_project_file(
        ctx,
        project_id=project_id,
        document_id=document_id,
    )
    return ApiResponse(
        success=True,
        message="File removed from project",
        data={"document_id": str(document_id), "removed": True},
    )
