import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FolderKanban,
  Globe,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { getConnectorCatalogMeta } from '@/features/admin/connectors/connectorCatalog';
import { DocumentSetModal } from '@/features/admin/documents/DocumentSetModal';
import {
  useDeleteDocumentSetMutation,
  useDocumentSetsQuery,
} from '@/hooks/useDocumentAdminQueries';

export function DocumentSetsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [banner, setBanner] = useState(null);

  const setsQuery = useDocumentSetsQuery();
  const deleteMutation = useDeleteDocumentSetMutation();

  const sets = useMemo(() => setsQuery.data?.data?.items || [], [setsQuery.data]);

  const filteredSets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return sets;
    return sets.filter((ds) => {
      const hay = [
        ds.name,
        ds.description || '',
        ...(ds.knowledge_bases || []).map((k) => k.name),
        ...(ds.connectors || []).map((c) => c.name),
      ]
        .join('\n')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sets, searchTerm]);

  const openCreateModal = () => {
    setEditingSet(null);
    setModalOpen(true);
  };

  const openEditModal = (ds) => {
    setEditingSet(ds);
    setModalOpen(true);
  };

  const handleDelete = async (ds) => {
    if (confirmDeleteId !== ds.id) {
      setConfirmDeleteId(ds.id);
      return;
    }
    try {
      await deleteMutation.mutateAsync(ds.id);
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: `Deleted document set "${ds.name}".` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to delete document set.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Header matching Onyx Document Sets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <FolderKanban className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Document Sets
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Group Knowledge Bases and Connectors into curated collections for Search filters and AI Agents.
            </p>
          </div>
        </div>

        <button type="button" onClick={openCreateModal} className="cube-btn-primary text-xs">
          <Plus className="h-3.5 w-3.5" />
          <span>New Document Set</span>
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search Filter */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search document sets, Knowledge Bases, or connectors..."
          aria-label="Search document sets"
          className="cube-input py-2 !pl-9 text-xs"
        />
      </div>

      {/* Document Sets Table */}
      {setsQuery.isLoading ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading document sets...
        </div>
      ) : filteredSets.length === 0 ? (
        <div className="cube-surface flex flex-col items-center justify-center p-10 text-center">
          <FolderKanban className="mb-2 h-8 w-8 text-[var(--text-02)]" />
          <h3 className="text-sm font-semibold text-[var(--text-05)]">
            {sets.length === 0 ? 'No Document Sets Yet' : 'No Matching Document Sets'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--text-03)]">
            {sets.length === 0
              ? 'Combine one or more Knowledge Bases and Connectors into a single searchable Document Set.'
              : `No document sets match "${searchTerm}".`}
          </p>
          {sets.length === 0 && (
            <button type="button" onClick={openCreateModal} className="cube-btn-primary mt-4 text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Document Set</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] shadow-[var(--shadow-box-01)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-01)] text-[11px] tracking-wider text-[var(--text-02)] uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Attached Sources</th>
                <th className="px-4 py-3 font-semibold">Access</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-01)]">
              {filteredSets.map((ds) => (
                <tr key={ds.id} className="hover:bg-[var(--background-tint-01)]/40">
                  <td className="px-4 py-3.5 align-top">
                    <button
                      type="button"
                      onClick={() => openEditModal(ds)}
                      className="text-left text-sm font-bold text-[var(--text-05)] hover:text-[var(--theme-primary-04)] hover:underline"
                    >
                      {ds.name}
                    </button>
                    {ds.description && (
                      <p className="mt-0.5 max-w-xs text-[11px] text-[var(--text-03)]">
                        {ds.description}
                      </p>
                    )}
                    <div className="mt-1 text-[11px] text-[var(--text-02)]">
                      {ds.indexed_documents} / {ds.total_documents} docs indexed
                    </div>
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    <div className="flex flex-wrap gap-1.5">
                      {(ds.knowledge_bases || []).map((kb) => (
                        <span
                          key={kb.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-1 text-[11px] text-[var(--text-04)]"
                        >
                          <BookOpen className="h-3 w-3 text-[var(--theme-primary-04)]" />
                          <span>{kb.name}</span>
                        </span>
                      ))}
                      {(ds.connectors || []).map((cfg) => {
                        const meta = getConnectorCatalogMeta(cfg.connector_type);
                        const Icon = meta.icon;
                        return (
                          <span
                            key={cfg.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-1 text-[11px] text-[var(--text-04)]"
                          >
                            <Icon className={`h-3 w-3 ${meta.iconColor}`} />
                            <span>{cfg.name}</span>
                          </span>
                        );
                      })}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    {ds.is_public ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                        <Globe className="h-3 w-3" />
                        <span>Public</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                        <Lock className="h-3 w-3" />
                        <span>
                          Restricted ({(ds.group_ids?.length || 0) + (ds.user_ids?.length || 0)})
                        </span>
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 align-top">
                    {ds.is_up_to_date ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Up to date</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sky-400">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Syncing</span>
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-right align-top">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(ds)}
                        className="cube-btn-secondary px-2.5 py-1 text-xs"
                        title="Edit Document Set"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(ds)}
                        onBlur={() => {
                          if (confirmDeleteId === ds.id) setConfirmDeleteId(null);
                        }}
                        disabled={deleteMutation.isPending}
                        className={`rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors ${
                          confirmDeleteId === ds.id
                            ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                            : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:border-rose-500/40 hover:text-rose-400'
                        }`}
                      >
                        {confirmDeleteId === ds.id ? (
                          <span>Confirm?</span>
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DocumentSetModal
        open={modalOpen}
        editingSet={editingSet}
        onClose={() => setModalOpen(false)}
        onSaved={(msg) => setBanner({ type: 'success', text: msg })}
      />
    </div>
  );
}
