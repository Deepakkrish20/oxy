"""Project service managing folders, chat assignments, files, and prompt context injection."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.context import TenantContext
from app.core.exceptions import ForbiddenException, NotFoundException
from app.db.models import (
    Conversation,
    Document,
    DocumentChunk,
    KnowledgeBase,
    ProjectFileLink,
    UserProject,
)
from app.schemas.chat import ConversationSummary
from app.schemas.projects import ProjectFileItem, ProjectSummary
from app.services.documents.service import DocumentService

PROJECT_KB_NAME = "Project Workspace Files"
MAX_INLINE_PROJECT_CHARS = 8000


class ProjectService:
    """User- and tenant-scoped project folder service."""

    def __init__(
        self,
        db: Session,
        document_service: DocumentService | None = None,
    ) -> None:
        self._db = db
        self._doc_service = document_service

    @staticmethod
    def _to_conv_summary(conv: Conversation) -> ConversationSummary:
        return ConversationSummary(
            id=conv.id,
            agent_id=conv.agent_id,
            project_id=conv.project_id,
            title=conv.title,
            model_provider=conv.model_provider,
            model_name=conv.model_name,
            is_pinned=conv.is_pinned,
            is_archived=conv.is_archived,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
        )

    def _get_owned_project(self, tenant: TenantContext, project_id: UUID) -> UserProject:
        project = (
            self._db.execute(
                select(UserProject)
                .options(
                    joinedload(UserProject.conversations),
                    joinedload(UserProject.file_links).joinedload(ProjectFileLink.document),
                )
                .where(
                    UserProject.id == project_id,
                    UserProject.organization_id == tenant.organization_id,
                )
            )
            .unique()
            .scalar_one_or_none()
        )
        if project is None:
            raise NotFoundException("Project not found.")
        if project.user_id != tenant.user_id:
            raise ForbiddenException("You do not have permission to access this project.")
        return project

    def _to_project_summary(self, project: UserProject) -> ProjectSummary:
        active_convs = sorted(
            [c for c in project.conversations if not c.is_archived],
            key=lambda c: (c.is_pinned, c.updated_at),
            reverse=True,
        )
        return ProjectSummary(
            id=project.id,
            name=project.name,
            description=project.description,
            instructions=project.instructions,
            display_order=project.display_order,
            conversation_count=len(active_convs),
            file_count=len(project.file_links),
            conversations=[self._to_conv_summary(c) for c in active_convs],
            created_at=project.created_at,
            updated_at=project.updated_at,
        )

    def _to_file_items(self, project: UserProject) -> list[ProjectFileItem]:
        items: list[ProjectFileItem] = []
        for link in sorted(project.file_links, key=lambda lnk: lnk.created_at, reverse=True):
            doc = link.document
            if doc is None:
                continue
            items.append(
                ProjectFileItem(
                    id=link.id,
                    document_id=doc.id,
                    knowledge_base_id=doc.knowledge_base_id,
                    title=doc.title,
                    content_type=doc.content_type,
                    status=doc.status,
                    file_size_bytes=doc.file_size_bytes,
                    chunk_count=doc.chunk_count,
                    created_at=link.created_at,
                )
            )
        return items

    def list_projects(self, tenant: TenantContext) -> list[ProjectSummary]:
        """List projects owned by the current user in sidebar display order."""
        stmt = (
            select(UserProject)
            .options(
                joinedload(UserProject.conversations),
                joinedload(UserProject.file_links),
            )
            .where(
                UserProject.organization_id == tenant.organization_id,
                UserProject.user_id == tenant.user_id,
            )
            .order_by(UserProject.display_order.asc(), UserProject.updated_at.desc())
        )
        projects = self._db.execute(stmt).unique().scalars().all()
        return [self._to_project_summary(p) for p in projects]

    def create_project(
        self,
        tenant: TenantContext,
        *,
        name: str,
        description: str | None = None,
        instructions: str | None = None,
    ) -> dict:
        """Create a new workspace project folder."""
        project = UserProject(
            organization_id=tenant.organization_id,
            user_id=tenant.user_id,
            name=name.strip(),
            description=description.strip() if description else None,
            instructions=instructions.strip() if instructions else None,
            display_order=0,
        )
        self._db.add(project)
        self._db.commit()
        loaded = self._get_owned_project(tenant, project.id)
        return {
            "project": self._to_project_summary(loaded),
            "files": [],
        }

    def get_project_detail(self, tenant: TenantContext, project_id: UUID) -> dict:
        """Fetch full project metadata, instructions, files, and conversations."""
        project = self._get_owned_project(tenant, project_id)
        return {
            "project": self._to_project_summary(project),
            "files": self._to_file_items(project),
        }

    def update_project(
        self,
        tenant: TenantContext,
        project_id: UUID,
        *,
        name: str | None = None,
        description: str | None = None,
        instructions: str | None = None,
    ) -> dict:
        """Update project name, description, or custom instructions."""
        project = self._get_owned_project(tenant, project_id)
        if name is not None:
            project.name = name.strip()
        if description is not None:
            project.description = description.strip() or None
        if instructions is not None:
            project.instructions = instructions.strip() or None
        project.updated_at = datetime.now(UTC)
        self._db.commit()
        loaded = self._get_owned_project(tenant, project.id)
        return {
            "project": self._to_project_summary(loaded),
            "files": self._to_file_items(loaded),
        }

    def delete_project(self, tenant: TenantContext, project_id: UUID) -> None:
        """Delete a project folder while preserving its conversations in Recents."""
        project = self._get_owned_project(tenant, project_id)
        for conv in project.conversations:
            conv.project_id = None
        self._db.delete(project)
        self._db.commit()

    def reorder_projects(
        self, tenant: TenantContext, project_ids: list[UUID]
    ) -> list[ProjectSummary]:
        """Update display_order for owned projects matching the requested ID sequence."""
        order_map = {pid: idx for idx, pid in enumerate(project_ids)}
        projects = (
            self._db.execute(
                select(UserProject).where(
                    UserProject.organization_id == tenant.organization_id,
                    UserProject.user_id == tenant.user_id,
                )
            )
            .scalars()
            .all()
        )
        for proj in projects:
            if proj.id in order_map:
                proj.display_order = order_map[proj.id]
        self._db.commit()
        return self.list_projects(tenant)

    def move_conversation(
        self,
        tenant: TenantContext,
        *,
        project_id: UUID,
        conversation_id: UUID,
        assign: bool,
    ) -> ConversationSummary:
        """Move an owned conversation into (assign=True) or out of (assign=False) a project."""
        project = self._get_owned_project(tenant, project_id)
        conv = self._db.execute(
            select(Conversation).where(
                Conversation.id == conversation_id,
                Conversation.organization_id == tenant.organization_id,
            )
        ).scalar_one_or_none()
        if conv is None:
            raise NotFoundException("Conversation not found.")
        if conv.user_id != tenant.user_id:
            raise ForbiddenException("You do not have permission to move this conversation.")

        conv.project_id = project.id if assign else None
        conv.updated_at = datetime.now(UTC)
        self._db.commit()
        self._db.refresh(conv)
        return self._to_conv_summary(conv)

    def _get_or_create_project_kb(self, tenant: TenantContext) -> KnowledgeBase:
        kb = self._db.execute(
            select(KnowledgeBase).where(
                KnowledgeBase.organization_id == tenant.organization_id,
                KnowledgeBase.name == PROJECT_KB_NAME,
            )
        ).scalar_one_or_none()
        if kb is None:
            kb = KnowledgeBase(
                organization_id=tenant.organization_id,
                name=PROJECT_KB_NAME,
                description="Managed knowledge base storing uploaded Project workspace files.",
            )
            self._db.add(kb)
            self._db.commit()
            self._db.refresh(kb)
        return kb

    def upload_project_file(
        self,
        tenant: TenantContext,
        *,
        project_id: UUID,
        filename: str,
        content_type: str,
        data: bytes,
    ) -> ProjectFileItem:
        """Upload a file into MinIO + Document ingestion and attach it to the project."""
        if self._doc_service is None:
            raise RuntimeError("DocumentService is required for project file uploads.")

        project = self._get_owned_project(tenant, project_id)
        kb = self._get_or_create_project_kb(tenant)

        upload_result = self._doc_service.upload_document(
            tenant=tenant,
            knowledge_base_id=kb.id,
            filename=filename,
            content_type=content_type,
            data=data,
            title=filename,
        )
        doc_summary = upload_result.document

        link = self._db.execute(
            select(ProjectFileLink).where(
                ProjectFileLink.project_id == project.id,
                ProjectFileLink.document_id == doc_summary.id,
            )
        ).scalar_one_or_none()
        if link is None:
            link = ProjectFileLink(
                organization_id=tenant.organization_id,
                project_id=project.id,
                document_id=doc_summary.id,
            )
            self._db.add(link)
            self._db.commit()
            self._db.refresh(link)

        return ProjectFileItem(
            id=link.id,
            document_id=doc_summary.id,
            knowledge_base_id=doc_summary.knowledge_base_id,
            title=doc_summary.title,
            content_type=doc_summary.content_type,
            status=doc_summary.status,
            file_size_bytes=doc_summary.file_size_bytes,
            chunk_count=doc_summary.chunk_count,
            created_at=link.created_at,
        )

    def attach_existing_document(
        self,
        tenant: TenantContext,
        *,
        project_id: UUID,
        document_id: UUID,
    ) -> ProjectFileItem:
        """Attach an existing organization document into the project."""
        project = self._get_owned_project(tenant, project_id)
        doc = self._db.execute(
            select(Document).where(
                Document.id == document_id,
                Document.organization_id == tenant.organization_id,
            )
        ).scalar_one_or_none()
        if doc is None:
            raise NotFoundException("Document not found.")

        link = self._db.execute(
            select(ProjectFileLink).where(
                ProjectFileLink.project_id == project.id,
                ProjectFileLink.document_id == doc.id,
            )
        ).scalar_one_or_none()
        if link is None:
            link = ProjectFileLink(
                organization_id=tenant.organization_id,
                project_id=project.id,
                document_id=doc.id,
            )
            self._db.add(link)
            self._db.commit()
            self._db.refresh(link)

        return ProjectFileItem(
            id=link.id,
            document_id=doc.id,
            knowledge_base_id=doc.knowledge_base_id,
            title=doc.title,
            content_type=doc.content_type,
            status=doc.status,
            file_size_bytes=doc.file_size_bytes,
            chunk_count=doc.chunk_count,
            created_at=link.created_at,
        )

    def detach_project_file(
        self,
        tenant: TenantContext,
        *,
        project_id: UUID,
        document_id: UUID,
    ) -> None:
        """Remove a document link from a project."""
        self._get_owned_project(tenant, project_id)
        link = self._db.execute(
            select(ProjectFileLink).where(
                ProjectFileLink.project_id == project_id,
                ProjectFileLink.document_id == document_id,
                ProjectFileLink.organization_id == tenant.organization_id,
            )
        ).scalar_one_or_none()
        if link is None:
            raise NotFoundException("Project file link not found.")
        self._db.delete(link)
        self._db.commit()

    def build_project_context(
        self,
        tenant: TenantContext,
        project_id: UUID,
    ) -> tuple[str | None, list[UUID]]:
        """Return combined prompt instructions (plus small inline files) and linked KB IDs."""
        project = self._get_owned_project(tenant, project_id)
        sections: list[str] = []
        if project.instructions:
            sections.append(f"Project Instructions ({project.name}):\n{project.instructions}")

        doc_ids = [link.document_id for link in project.file_links if link.document is not None]
        kb_ids = list(
            dict.fromkeys(
                link.document.knowledge_base_id
                for link in project.file_links
                if link.document is not None
            )
        )

        if doc_ids:
            chunks = (
                self._db.execute(
                    select(DocumentChunk)
                    .where(
                        DocumentChunk.organization_id == tenant.organization_id,
                        DocumentChunk.document_id.in_(doc_ids),
                    )
                    .order_by(DocumentChunk.document_id.asc(), DocumentChunk.chunk_index.asc())
                )
                .scalars()
                .all()
            )
            doc_titles = {
                link.document_id: link.document.title
                for link in project.file_links
                if link.document is not None
            }
            inline_parts: list[str] = []
            running_chars = 0
            for chunk in chunks:
                entry = f"[{doc_titles.get(chunk.document_id, 'Project File')}]\n{chunk.content}"
                if running_chars + len(entry) > MAX_INLINE_PROJECT_CHARS:
                    break
                inline_parts.append(entry)
                running_chars += len(entry)

            if inline_parts:
                sections.append(
                    "Attached Project File Excerpts:\n" + "\n\n".join(inline_parts)
                )

        combined = "\n\n".join(sections) if sections else None
        return combined, kb_ids
