"""Tenant-scoped service for curated Document Sets grouping Knowledge Bases and Connectors."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.context import TenantContext
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.db.models import (
    ConnectorConfig,
    Document,
    DocumentSet,
    DocumentSetConnector,
    DocumentSetKnowledgeBase,
    KnowledgeBase,
)
from app.schemas.common import PaginatedResponse, PaginationParams
from app.schemas.document_sets import (
    DocumentSetConnectorRef,
    DocumentSetCreateRequest,
    DocumentSetKBRef,
    DocumentSetSummary,
    DocumentSetUpdateRequest,
)


class DocumentSetService:
    """Manages Document Sets and their linked Knowledge Bases and Connectors."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def _validate_linked_entities(
        self,
        organization_id: UUID,
        kb_ids: list[UUID],
        connector_ids: list[UUID],
    ) -> tuple[list[UUID], list[UUID]]:
        unique_kb_ids = list(dict.fromkeys(kb_ids))
        unique_conn_ids = list(dict.fromkeys(connector_ids))
        if not unique_kb_ids and not unique_conn_ids:
            raise BadRequestException(
                "Select at least one Knowledge Base or Connector for a Document Set."
            )

        if unique_kb_ids:
            found_kbs = set(
                self._db.execute(
                    select(KnowledgeBase.id).where(
                        KnowledgeBase.organization_id == organization_id,
                        KnowledgeBase.id.in_(unique_kb_ids),
                    )
                )
                .scalars()
                .all()
            )
            if len(found_kbs) != len(unique_kb_ids):
                raise NotFoundException("One or more Knowledge Bases were not found in tenant.")

        if unique_conn_ids:
            found_conns = set(
                self._db.execute(
                    select(ConnectorConfig.id).where(
                        ConnectorConfig.organization_id == organization_id,
                        ConnectorConfig.id.in_(unique_conn_ids),
                    )
                )
                .scalars()
                .all()
            )
            if len(found_conns) != len(unique_conn_ids):
                raise NotFoundException("One or more Connectors were not found in tenant.")

        return unique_kb_ids, unique_conn_ids

    def _hydrate_sets(
        self, organization_id: UUID, sets: list[DocumentSet]
    ) -> list[DocumentSetSummary]:
        if not sets:
            return []
        set_ids = [s.id for s in sets]

        kb_links = self._db.execute(
            select(DocumentSetKnowledgeBase).where(
                DocumentSetKnowledgeBase.document_set_id.in_(set_ids)
            )
        ).scalars().all()
        conn_links = self._db.execute(
            select(DocumentSetConnector).where(
                DocumentSetConnector.document_set_id.in_(set_ids)
            )
        ).scalars().all()

        all_kb_ids = list({link.knowledge_base_id for link in kb_links})
        all_conn_ids = list({link.connector_config_id for link in conn_links})

        kbs_by_id: dict[UUID, KnowledgeBase] = {}
        if all_kb_ids:
            for kb in (
                self._db.execute(
                    select(KnowledgeBase).where(
                        KnowledgeBase.organization_id == organization_id,
                        KnowledgeBase.id.in_(all_kb_ids),
                    )
                )
                .scalars()
                .all()
            ):
                kbs_by_id[kb.id] = kb

        conns_by_id: dict[UUID, ConnectorConfig] = {}
        if all_conn_ids:
            for cfg in (
                self._db.execute(
                    select(ConnectorConfig).where(
                        ConnectorConfig.organization_id == organization_id,
                        ConnectorConfig.id.in_(all_conn_ids),
                    )
                )
                .scalars()
                .all()
            ):
                conns_by_id[cfg.id] = cfg
                if cfg.knowledge_base_id not in kbs_by_id:
                    all_kb_ids.append(cfg.knowledge_base_id)

        doc_counts: dict[UUID, dict[str, int]] = {}
        unique_stat_kb_ids = list(set(all_kb_ids))
        if unique_stat_kb_ids:
            rows = self._db.execute(
                select(Document.knowledge_base_id, Document.status, func.count())
                .where(
                    Document.organization_id == organization_id,
                    Document.knowledge_base_id.in_(unique_stat_kb_ids),
                )
                .group_by(Document.knowledge_base_id, Document.status)
            ).all()
            for kb_id, status_val, cnt in rows:
                bucket = doc_counts.setdefault(kb_id, {})
                bucket[status_val] = int(cnt)

        kb_ids_per_set: dict[UUID, list[UUID]] = {}
        for link in kb_links:
            kb_ids_per_set.setdefault(link.document_set_id, []).append(link.knowledge_base_id)

        conn_ids_per_set: dict[UUID, list[UUID]] = {}
        for link in conn_links:
            conn_ids_per_set.setdefault(link.document_set_id, []).append(link.connector_config_id)

        summaries: list[DocumentSetSummary] = []
        for s in sets:
            linked_kb_ids = kb_ids_per_set.get(s.id, [])
            linked_conn_ids = conn_ids_per_set.get(s.id, [])

            kb_refs: list[DocumentSetKBRef] = []
            effective_kb_ids: set[UUID] = set()
            for kb_id in linked_kb_ids:
                kb_obj = kbs_by_id.get(kb_id)
                if kb_obj is None:
                    continue
                effective_kb_ids.add(kb_id)
                kb_total = sum(doc_counts.get(kb_id, {}).values())
                kb_refs.append(
                    DocumentSetKBRef(id=kb_obj.id, name=kb_obj.name, document_count=kb_total)
                )

            conn_refs: list[DocumentSetConnectorRef] = []
            any_syncing = False
            for conn_id in linked_conn_ids:
                cfg = conns_by_id.get(conn_id)
                if cfg is None:
                    continue
                effective_kb_ids.add(cfg.knowledge_base_id)
                if cfg.last_sync_status == "running":
                    any_syncing = True
                conn_refs.append(
                    DocumentSetConnectorRef(
                        id=cfg.id,
                        name=cfg.name,
                        connector_type=cfg.connector_type,
                        knowledge_base_id=cfg.knowledge_base_id,
                        last_sync_status=cfg.last_sync_status,
                        is_enabled=cfg.is_enabled,
                    )
                )

            total_docs = 0
            indexed_docs = 0
            pending_docs = 0
            for kb_id in effective_kb_ids:
                counts = doc_counts.get(kb_id, {})
                total_docs += sum(counts.values())
                indexed_docs += counts.get("indexed", 0)
                pending_docs += counts.get("pending", 0) + counts.get("processing", 0)

            summaries.append(
                DocumentSetSummary(
                    id=s.id,
                    name=s.name,
                    description=s.description,
                    is_public=s.is_public,
                    user_ids=[UUID(u) for u in (s.user_ids_json or [])],
                    group_ids=[UUID(g) for g in (s.group_ids_json or [])],
                    knowledge_bases=kb_refs,
                    connectors=conn_refs,
                    total_documents=total_docs,
                    indexed_documents=indexed_docs,
                    is_up_to_date=(not any_syncing and pending_docs == 0),
                    created_at=s.created_at,
                    updated_at=s.updated_at,
                )
            )

        return summaries

    def list_sets(
        self,
        tenant: TenantContext,
        pagination: PaginationParams,
        search_query: str | None = None,
    ) -> PaginatedResponse[DocumentSetSummary]:
        """List Document Sets scoped to organization_id with optional name search."""
        filters = [DocumentSet.organization_id == tenant.organization_id]
        if search_query and search_query.strip():
            filters.append(DocumentSet.name.ilike(f"%{search_query.strip()}%"))

        total = int(
            self._db.execute(
                select(func.count()).select_from(DocumentSet).where(*filters)
            ).scalar_one()
        )
        rows = list(
            self._db.execute(
                select(DocumentSet)
                .where(*filters)
                .order_by(DocumentSet.created_at.desc())
                .limit(pagination.limit)
                .offset(pagination.offset)
            )
            .scalars()
            .all()
        )
        return PaginatedResponse(
            items=self._hydrate_sets(tenant.organization_id, rows),
            total=total,
            limit=pagination.limit,
            offset=pagination.offset,
        )

    def get_set(self, tenant: TenantContext, set_id: UUID) -> DocumentSetSummary:
        """Fetch one Document Set within tenant scope."""
        row = self._db.execute(
            select(DocumentSet).where(
                DocumentSet.organization_id == tenant.organization_id,
                DocumentSet.id == set_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Document set not found.")
        return self._hydrate_sets(tenant.organization_id, [row])[0]

    def create_set(
        self, tenant: TenantContext, payload: DocumentSetCreateRequest
    ) -> DocumentSetSummary:
        """Create a new Document Set attaching Knowledge Bases and Connectors."""
        clean_name = payload.name.strip()
        existing = self._db.execute(
            select(DocumentSet.id).where(
                DocumentSet.organization_id == tenant.organization_id,
                DocumentSet.name == clean_name,
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise ConflictException(f"Document set '{clean_name}' already exists.")

        kb_ids, conn_ids = self._validate_linked_entities(
            tenant.organization_id,
            payload.knowledge_base_ids,
            payload.connector_config_ids,
        )

        row = DocumentSet(
            organization_id=tenant.organization_id,
            name=clean_name,
            description=(payload.description or "").strip() or None,
            is_public=payload.is_public,
            user_ids_json=[] if payload.is_public else [str(u) for u in payload.user_ids],
            group_ids_json=[] if payload.is_public else [str(g) for g in payload.group_ids],
            created_by_user_id=tenant.user_id,
        )
        self._db.add(row)
        self._db.flush()

        for kb_id in kb_ids:
            self._db.add(DocumentSetKnowledgeBase(document_set_id=row.id, knowledge_base_id=kb_id))
        for conn_id in conn_ids:
            self._db.add(DocumentSetConnector(document_set_id=row.id, connector_config_id=conn_id))

        self._db.commit()
        self._db.refresh(row)
        return self._hydrate_sets(tenant.organization_id, [row])[0]

    def update_set(
        self,
        tenant: TenantContext,
        set_id: UUID,
        payload: DocumentSetUpdateRequest,
    ) -> DocumentSetSummary:
        """Update an existing Document Set's metadata, visibility, or linked sources."""
        row = self._db.execute(
            select(DocumentSet).where(
                DocumentSet.organization_id == tenant.organization_id,
                DocumentSet.id == set_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Document set not found.")

        if payload.name is not None:
            clean_name = payload.name.strip()
            conflict = self._db.execute(
                select(DocumentSet.id).where(
                    DocumentSet.organization_id == tenant.organization_id,
                    DocumentSet.name == clean_name,
                    DocumentSet.id != row.id,
                )
            ).scalar_one_or_none()
            if conflict is not None:
                raise ConflictException(f"Document set '{clean_name}' already exists.")
            row.name = clean_name

        if payload.description is not None:
            row.description = payload.description.strip() or None

        if payload.is_public is not None:
            row.is_public = payload.is_public
            if payload.is_public:
                row.user_ids_json = []
                row.group_ids_json = []

        if not row.is_public:
            if payload.user_ids is not None:
                row.user_ids_json = [str(u) for u in payload.user_ids]
            if payload.group_ids is not None:
                row.group_ids_json = [str(g) for g in payload.group_ids]

        if payload.knowledge_base_ids is not None or payload.connector_config_ids is not None:
            current_kbs = [link.knowledge_base_id for link in row.knowledge_base_links]
            current_conns = [link.connector_config_id for link in row.connector_links]
            target_kbs = (
                payload.knowledge_base_ids
                if payload.knowledge_base_ids is not None
                else current_kbs
            )
            target_conns = (
                payload.connector_config_ids
                if payload.connector_config_ids is not None
                else current_conns
            )
            valid_kbs, valid_conns = self._validate_linked_entities(
                tenant.organization_id, target_kbs, target_conns
            )

            row.knowledge_base_links.clear()
            row.connector_links.clear()
            self._db.flush()

            for kb_id in valid_kbs:
                row.knowledge_base_links.append(
                    DocumentSetKnowledgeBase(document_set_id=row.id, knowledge_base_id=kb_id)
                )
            for conn_id in valid_conns:
                row.connector_links.append(
                    DocumentSetConnector(document_set_id=row.id, connector_config_id=conn_id)
                )

        self._db.commit()
        self._db.refresh(row)
        return self._hydrate_sets(tenant.organization_id, [row])[0]

    def delete_set(self, tenant: TenantContext, set_id: UUID) -> None:
        """Delete a Document Set without deleting underlying Knowledge Bases or documents."""
        row = self._db.execute(
            select(DocumentSet).where(
                DocumentSet.organization_id == tenant.organization_id,
                DocumentSet.id == set_id,
            )
        ).scalar_one_or_none()
        if row is None:
            raise NotFoundException("Document set not found.")
        self._db.delete(row)
        self._db.commit()
