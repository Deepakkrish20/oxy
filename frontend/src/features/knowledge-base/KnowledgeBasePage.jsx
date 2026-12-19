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
import { ScheduledConnectorsPanel } from '@/features/knowledge-base/components/ScheduledConnectorsPanel';
import {
  useConnectorConfigsQuery,
  useConnectorTypesQuery,
  useCreateConnectorConfigMutation,
  useCreateKnowledgeBaseMutation,
  useDeleteConnectorConfigMutation,
  useDeleteKnowledgeBaseMutation,
  useKnowledgeBasesQuery,
  useSyncConnectorConfigMutation,
  useSyncConnectorMutation,
  useUpdateConnectorConfigMutation,
  useUpdateKnowledgeBaseMutation,
} from '@/hooks/useKnowledgeBaseQueries';

export function KnowledgeBasePage() {
  const [showForm, setShowForm] = useState(false);
  const [editingKb, setEditingKb] = useState(null);
  const [apiNotice, setApiNotice] = useState(null);

  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const connectorTypesQuery = useConnectorTypesQuery();
  const connectorConfigsQuery = useConnectorConfigsQuery();
  const createMutation = useCreateKnowledgeBaseMutation();
  const updateMutation = useUpdateKnowledgeBaseMutation();
  const deleteMutation = useDeleteKnowledgeBaseMutation();
  const syncMutation = useSyncConnectorMutation();
  const createConfigMutation = useCreateConnectorConfigMutation();
  const updateConfigMutation = useUpdateConnectorConfigMutation();
  const deleteConfigMutation = useDeleteConnectorConfigMutation();
  const syncConfigMutation = useSyncConnectorConfigMutation();

  const knowledgeBases = useMemo(
    () => knowledgeBasesQuery.data?.data?.items || [],
    [knowledgeBasesQuery.data]
  );
  const connectorTypes = useMemo(
    () => connectorTypesQuery.data?.data || [],
    [connectorTypesQuery.data]
  );
  const connectorConfigs = useMemo(
    () => connectorConfigsQuery.data?.data?.items || [],
    [connectorConfigsQuery.data]
  );
  const knowledgeBaseMap = useMemo(() => {
    const map = {};
    for (const kb of knowledgeBases) {
      map[kb.id] = kb.name;
    }
    return map;
  }, [knowledgeBases]);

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
      const skipped = response?.data?.skipped_count ?? 0;
      setApiNotice({
        tone: 'success',
        text: `Synced ${count} ${count === 1 ? 'document' : 'documents'} (${skipped} unchanged skipped) via ${payload.connector_type}.`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Connector sync failed.',
      });
    }
  };

  const handleSaveConnectorConfig = async (payload) => {
    try {
      await createConfigMutation.mutateAsync(payload);
      setApiNotice({
        tone: 'success',
        text: `Saved connector "${payload.name}" (${payload.sync_interval_minutes ? `every ${payload.sync_interval_minutes}m` : 'manual'}).`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Failed to save connector schedule.',
      });
    }
  };

  const handleSyncSavedConfig = async (configId) => {
    try {
      const response = await syncConfigMutation.mutateAsync(configId);
      const run = response?.data;
      setApiNotice({
        tone: 'success',
        text: `Sync complete: ${run?.items_synced ?? 0} synced, ${run?.items_skipped ?? 0} unchanged skipped.`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Scheduled connector sync failed.',
      });
    }
  };

  const handleToggleConnectorEnabled = async (cfg) => {
    try {
      await updateConfigMutation.mutateAsync({
        id: cfg.id,
        payload: { is_enabled: !cfg.is_enabled },
      });
      setApiNotice({
        tone: 'info',
        text: `${cfg.is_enabled ? 'Paused' : 'Enabled'} schedule for "${cfg.name}".`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Failed to update connector state.',
      });
    }
  };

  const handleDeleteConnectorConfig = async (cfg) => {
    try {
      await deleteConfigMutation.mutateAsync(cfg.id);
      setApiNotice({
        tone: 'info',
        text: `Deleted connector "${cfg.name}".`,
      });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Failed to delete connector configuration.',
      });
    }
  };

  const statCards = [
    {
      label: 'Knowledge Bases',
      value: String(knowledgeBases.length),
      icon: Database,
      tint: 'from-teal-500 to-emerald-600',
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
      tint: 'from-cyan-500 to-teal-600',
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Top Hero Card */}
      <section className="theme-transition onyx-surface bg-dot-grid relative overflow-hidden p-6 sm:p-8">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-01)] bg-[var(--theme-primary-00)] px-3 py-1 text-xs font-semibold text-[var(--theme-primary-05)]">
              <BookOpen className="h-3.5 w-3.5" />
              Knowledge Collections
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-05)] sm:text-3xl">
              Organize &amp; Ground Enterprise Knowledge
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--text-03)]">
              Manage tenant-isolated vector collections, attach documents, and sync external web
              &amp; workspace sources for Retrieval-Augmented Generation.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="onyx-btn-primary px-4 py-2.5 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Create Knowledge Base</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <div className="relative h-40 w-full max-w-xs overflow-hidden rounded-2xl border border-zinc-200/80 shadow-sm dark:border-white/10">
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
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-[#2a1218] dark:text-rose-200'
                : apiNotice.tone === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-01)] bg-[var(--theme-primary-00)] text-[var(--theme-primary-05)]'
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
              className="theme-transition onyx-surface flex items-center gap-4 p-4"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${card.tint} text-white shadow-sm`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-bold leading-none text-zinc-900 dark:text-white">
                  {card.value}
                </p>
                <p className="mt-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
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

      {/* Connector Sync & Saved Schedules */}
      <ConnectorSyncPanel
        connectorTypes={connectorTypes}
        knowledgeBases={knowledgeBases}
        isSyncing={syncMutation.isPending}
        isSavingSchedule={createConfigMutation.isPending}
        onSync={handleSyncConnector}
        onSaveConfig={handleSaveConnectorConfig}
      />

      <ScheduledConnectorsPanel
        configs={connectorConfigs}
        knowledgeBaseMap={knowledgeBaseMap}
        syncingConfigId={syncConfigMutation.isPending ? syncConfigMutation.variables : null}
        togglingConfigId={
          updateConfigMutation.isPending ? updateConfigMutation.variables?.id : null
        }
        deletingConfigId={deleteConfigMutation.isPending ? deleteConfigMutation.variables : null}
        onSyncNow={handleSyncSavedConfig}
        onToggleEnabled={handleToggleConnectorEnabled}
        onDelete={handleDeleteConnectorConfig}
      />

      {/* Footer Quick Visual Info Card */}
      <section className="theme-transition onyx-surface flex flex-col items-center gap-5 p-5 sm:flex-row">
        <div className="h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-zinc-200/80 dark:border-white/10">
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
          <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
            Connected to PostgreSQL + pgvector &amp; MinIO
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Every Knowledge Base scopes vector similarity retrieval and document permissions to your
            organization tenant.
          </p>
        </div>
      </section>
    </div>
  );
}
