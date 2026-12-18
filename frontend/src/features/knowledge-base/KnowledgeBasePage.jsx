import { useMemo, useState } from 'react';
import { AlertCircle, BookOpen, Database, FileText, Plug, Plus, X } from 'lucide-react';
import kbBookDark from '@/assets/kb-book-dark.jpg';
import kbBookLight from '@/assets/kb-book-light.jpg';
import kbHeroDark from '@/assets/kb-hero-dark.jpg';
import kbHeroLight from '@/assets/kb-hero-light.jpg';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ConnectorSyncPanel } from '@/features/knowledge-base/components/ConnectorSyncPanel';
import { KnowledgeBaseForm } from '@/features/knowledge-base/components/KnowledgeBaseForm';
import { KnowledgeBaseGrid } from '@/features/knowledge-base/components/KnowledgeBaseGrid';
import {
  useConnectorTypesQuery,
  useCreateKnowledgeBaseMutation,
  useDeleteKnowledgeBaseMutation,
  useKnowledgeBasesQuery,
  useSyncConnectorMutation,
  useUpdateKnowledgeBaseMutation,
} from '@/hooks/useKnowledgeBaseQueries';

export function KnowledgeBasePage() {
  const [showForm, setShowForm] = useState(false);
  const [editingKb, setEditingKb] = useState(null);
  const [apiNotice, setApiNotice] = useState(null);

  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const connectorTypesQuery = useConnectorTypesQuery();
  const createMutation = useCreateKnowledgeBaseMutation();
  const updateMutation = useUpdateKnowledgeBaseMutation();
  const deleteMutation = useDeleteKnowledgeBaseMutation();
  const syncMutation = useSyncConnectorMutation();

  const knowledgeBases = useMemo(
    () => knowledgeBasesQuery.data?.data?.items || [],
    [knowledgeBasesQuery.data]
  );
  const connectorTypes = useMemo(
    () => connectorTypesQuery.data?.data || [],
    [connectorTypesQuery.data]
  );

  const totalDocuments = useMemo(
    () => knowledgeBases.reduce((sum, kb) => sum + (kb.document_count || 0), 0),
    [knowledgeBases]
  );

  const handleOpenCreate = () => {
    setEditingKb(null);
    setShowForm(true);
    setApiNotice(null);
  };

  const handleOpenEdit = (kb) => {
    setEditingKb(kb);
    setShowForm(true);
    setApiNotice(null);
  };

  const handleFormSubmit = async (payload) => {
    try {
      if (editingKb) {
        await updateMutation.mutateAsync({ id: editingKb.id, payload });
        setApiNotice({
          tone: 'success',
          text: `Updated knowledge base "${payload.name}".`,
        });
      } else {
        await createMutation.mutateAsync(payload);
        setApiNotice({
          tone: 'success',
          text: `Created knowledge base "${payload.name}".`,
        });
      }
      setShowForm(false);
      setEditingKb(null);
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Failed to save knowledge base.',
      });
    }
  };

  const handleDeleteKb = async (kb) => {
    try {
      await deleteMutation.mutateAsync(kb.id);
      setApiNotice({
        tone: 'info',
        text: `Deleted knowledge base "${kb.name}".`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || `Failed to delete "${kb.name}".`,
      });
    }
  };

  const handleSyncConnector = async (payload) => {
    try {
      const response = await syncMutation.mutateAsync(payload);
      const count = response?.data?.synced_count ?? 0;
      setApiNotice({
        tone: 'success',
        text: `Synced ${count} ${count === 1 ? 'document' : 'documents'} via ${payload.connector_type}.`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Connector sync failed.',
      });
    }
  };

  const statCards = [
    {
      label: 'Knowledge Bases',
      value: String(knowledgeBases.length),
      icon: Database,
      tint: 'from-blue-500 to-indigo-600',
    },
    {
      label: 'Indexed Documents',
      value: String(totalDocuments),
      icon: FileText,
      tint: 'from-emerald-500 to-teal-600',
    },
    {
      label: 'Available Connectors',
      value: String(connectorTypes.length),
      icon: Plug,
      tint: 'from-sky-500 to-blue-600',
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Top Hero Card */}
      <section className="theme-transition relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-r from-[#eef5ff] via-[#e4eeff] to-[#d9e8ff] p-6 shadow-xs sm:p-8 dark:border-sky-400/20 dark:bg-gradient-to-r dark:from-[#081533] dark:via-[#0b1d45] dark:to-[#112a63]">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300">
              <BookOpen className="h-3.5 w-3.5" />
              Knowledge Collections
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Organize &amp; Ground Enterprise Knowledge
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-300">
              Manage tenant-isolated vector collections, attach documents, and sync external web
              sources for Retrieval-Augmented Generation.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-600 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Create Knowledge Base</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <div className="relative h-40 w-full max-w-xs overflow-hidden rounded-2xl border border-blue-200/70 shadow-md dark:border-sky-400/25">
              <img
                src={kbHeroLight}
                alt="Knowledge Base Overview"
                className="h-full w-full object-cover dark:hidden"
              />
              <img
                src={kbHeroDark}
                alt="Knowledge Base Overview"
                className="hidden h-full w-full object-cover dark:block"
              />
            </div>
          </div>
        </div>

        {showForm && (
          <KnowledgeBaseForm
            initialKb={editingKb}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onSubmit={handleFormSubmit}
            onCancel={() => {
              setShowForm(false);
              setEditingKb(null);
            }}
          />
        )}

        {apiNotice && (
          <div
            role="status"
            className={`theme-transition mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              apiNotice.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-[#381227]/85 dark:text-rose-200'
                : apiNotice.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-blue-200 bg-blue-50 text-blue-800 dark:border-sky-400/30 dark:bg-[#0d1f47] dark:text-sky-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {apiNotice.tone === 'error' && <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>{apiNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiNotice(null)}
              aria-label="Dismiss notice"
              className="rounded-md p-1 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Live Stats Row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="theme-transition flex items-center gap-4 rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-xs backdrop-blur-xl dark:border-sky-400/18 dark:bg-[#081533]/88"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${card.tint} text-white shadow-sm`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">
                  {card.value}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {card.label}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Live Knowledge Base Grid */}
      {knowledgeBasesQuery.isLoading ? (
        <LoadingState message="Loading knowledge bases..." />
      ) : knowledgeBasesQuery.isError ? (
        <ErrorState
          title="Unable to load knowledge bases"
          message={knowledgeBasesQuery.error?.message}
          onRetry={() => knowledgeBasesQuery.refetch()}
        />
      ) : (
        <KnowledgeBaseGrid
          knowledgeBases={knowledgeBases}
          deletingId={deleteMutation.isPending ? deleteMutation.variables : null}
          onEdit={handleOpenEdit}
          onDelete={handleDeleteKb}
          onCreateNew={handleOpenCreate}
        />
      )}

      {/* Connector Sync Panel */}
      <ConnectorSyncPanel
        connectorTypes={connectorTypes}
        knowledgeBases={knowledgeBases}
        isSyncing={syncMutation.isPending}
        onSync={handleSyncConnector}
      />

      {/* Footer Quick Visual Info Card */}
      <section className="theme-transition flex flex-col items-center gap-5 rounded-2xl border border-slate-200/85 bg-white/85 p-5 sm:flex-row dark:border-sky-400/18 dark:bg-[#081533]/80">
        <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200/70 dark:border-sky-400/20">
          <img
            src={kbBookLight}
            alt="Knowledge Base Guide"
            className="h-full w-full object-cover dark:hidden"
          />
          <img
            src={kbBookDark}
            alt="Knowledge Base Guide"
            className="hidden h-full w-full object-cover dark:block"
          />
        </div>
        <div className="text-center sm:text-left">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Connected to PostgreSQL + pgvector &amp; MinIO
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Every Knowledge Base scopes vector similarity retrieval and document permissions to your
            organization tenant.
          </p>
        </div>
      </section>
    </div>
  );
}
