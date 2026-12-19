import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Pencil,
  Plug,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { IntegrationEditorModal } from '@/features/customize/IntegrationEditorModal';
import {
  useDeleteIntegrationMutation,
  useIntegrationsQuery,
  useProbeSavedIntegrationMutation,
  useUpdateIntegrationMutation,
} from '@/hooks/useCustomizeQueries';

const KIND_TABS = [
  { id: 'all', label: 'All' },
  { id: 'mcp', label: 'MCP Servers' },
  { id: 'openapi', label: 'OpenAPI REST' },
  { id: 'graphql', label: 'GraphQL' },
];

export function IntegrationsPage({ isAdminView = false }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [kindTab, setKindTab] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [probingId, setProbingId] = useState(null);
  const [banner, setBanner] = useState(null);

  const integrationsQuery = useIntegrationsQuery();
  const updateMutation = useUpdateIntegrationMutation();
  const probeMutation = useProbeSavedIntegrationMutation();
  const deleteMutation = useDeleteIntegrationMutation();

  const integrations = useMemo(
    () => integrationsQuery.data?.data || [],
    [integrationsQuery.data]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return integrations.filter((item) => {
      if (kindTab !== 'all' && item.kind !== kindTab) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        item.endpoint_url.toLowerCase().includes(q)
      );
    });
  }, [integrations, searchTerm, kindTab]);

  const handleProbe = async (item) => {
    setProbingId(item.id);
    try {
      const res = await probeMutation.mutateAsync(item.id);
      const data = res?.data;
      setBanner({
        type: data?.reachable ? 'success' : 'error',
        text: `${item.name}: ${data?.message || 'Probe completed.'}`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to probe integration.' });
    } finally {
      setProbingId(null);
    }
  };

  const handleToggleEnabled = async (item) => {
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        payload: { is_enabled: !item.is_enabled },
      });
      setBanner({
        type: 'success',
        text: item.is_enabled ? `Paused "${item.name}".` : `Enabled "${item.name}".`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update integration.' });
    }
  };

  const handleDelete = async (item) => {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    try {
      await deleteMutation.mutateAsync(item.id);
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: `Deleted "${item.name}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to delete integration.' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-emerald-400">
            <Plug className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              {isAdminView ? 'Action & MCP Integrations' : 'Custom Integrations'}
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Register MCP tool servers, OpenAPI REST specs, and GraphQL endpoints for CUBE Agents.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          className="cube-btn-primary text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Integration</span>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-64 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search MCP servers, OpenAPI specs, or endpoints..."
            aria-label="Search integrations"
            className="cube-input py-2 !pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {KIND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindTab(tab.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                kindTab === tab.id
                  ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                  : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {integrationsQuery.isLoading ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading integrations...
        </div>
      ) : filtered.length === 0 ? (
        <div className="cube-surface flex flex-col items-center justify-center p-10 text-center">
          <Plug className="mb-2 h-8 w-8 text-[var(--text-02)]" />
          <h3 className="text-sm font-semibold text-[var(--text-05)]">
            {integrations.length === 0 ? 'No Integrations Configured' : 'No Matching Integrations'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--text-03)]">
            Connect an MCP server URL or paste an OpenAPI 3.x specification so AI Agents can call live actions.
          </p>
          {integrations.length === 0 && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className="cube-btn-primary mt-4 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Integration</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const tools = item.discovered_tools || [];
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4 shadow-[var(--shadow-box-01)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[var(--background-tint-02)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--theme-primary-04)] uppercase">
                        {item.kind}
                      </span>
                      <h3 className="text-sm font-bold text-[var(--text-05)]">{item.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          !item.is_enabled
                            ? 'bg-[var(--background-tint-02)] text-[var(--text-03)]'
                            : item.last_probe_status === 'error' ||
                                item.last_probe_status === 'unreachable'
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {!item.is_enabled ? 'Paused' : item.last_probe_status || 'Configured'}
                      </span>
                    </div>

                    {item.description && (
                      <p className="mt-1 text-xs text-[var(--text-03)]">{item.description}</p>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-02)]">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <ExternalLink className="h-3 w-3" />
                        {item.endpoint_url}
                      </span>
                      {item.has_secret && (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <KeyRound className="h-3 w-3" />
                          <span>{item.masked_secret}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleProbe(item)}
                      disabled={probingId === item.id}
                      className="cube-btn-secondary px-2.5 py-1 text-xs"
                    >
                      {probingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Activity className="h-3.5 w-3.5 text-sky-400" />
                      )}
                      <span>Probe</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(item)}
                      className="cube-btn-secondary px-2.5 py-1 text-xs"
                    >
                      {item.is_enabled ? 'Disable' : 'Enable'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setModalOpen(true);
                      }}
                      className="cube-btn-secondary px-2.5 py-1 text-xs"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      onBlur={() => {
                        if (confirmDeleteId === item.id) setConfirmDeleteId(null);
                      }}
                      className={`rounded-xl border px-2.5 py-1 text-xs ${
                        confirmDeleteId === item.id
                          ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                          : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-rose-400'
                      }`}
                    >
                      {confirmDeleteId === item.id ? (
                        'Confirm?'
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {tools.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-01)] pt-3">
                    {tools.map((tool) => (
                      <span
                        key={`${tool.method}-${tool.name}`}
                        title={tool.description || tool.path}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-04)]"
                      >
                        <Wrench className="h-2.5 w-2.5 text-[var(--theme-primary-04)]" />
                        <span>
                          {tool.method} · {tool.name}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <IntegrationEditorModal
        open={modalOpen}
        editingIntegration={editingItem}
        onClose={() => setModalOpen(false)}
        onSaved={(msg) => setBanner({ type: 'success', text: msg })}
      />
    </div>
  );
}
