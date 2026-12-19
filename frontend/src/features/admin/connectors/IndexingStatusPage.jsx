import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { getConnectorCatalogMeta } from '@/features/admin/connectors/connectorCatalog';
import { IndexingOverviewCard } from '@/features/admin/connectors/IndexingOverviewCard';
import { formatRelativeTime } from '@/features/chat/components/sourceFormatters';
import {
  useDeleteConnectorConfigMutation,
  useIndexingOverviewQuery,
  useSyncConnectorConfigMutation,
  useUpdateConnectorConfigMutation,
} from '@/hooks/useKnowledgeBaseQueries';

const STATUS_BUCKETS = [
  { id: 'all', label: 'All' },
  { id: 'healthy', label: 'Healthy' },
  { id: 'running', label: 'Running' },
  { id: 'paused', label: 'Paused' },
  { id: 'failed', label: 'Failed' },
];

function resolveConnectorBucket(row) {
  const cfg = row.config;
  const runStatus = row.latest_run?.status;
  if (!cfg.is_enabled) return 'paused';
  if (cfg.last_sync_status === 'running' || runStatus === 'running') return 'running';
  if (cfg.last_sync_status === 'failed') return 'failed';
  return 'healthy';
}

function getStatusBadge(bucket, lastSyncStatus) {
  switch (bucket) {
    case 'running':
      return {
        label: 'Running',
        className: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
      };
    case 'failed':
      return {
        label: 'Failing',
        className: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
      };
    case 'paused':
      return {
        label: 'Paused',
        className: 'border-[var(--border-01)] bg-[var(--background-tint-02)] text-[var(--text-03)]',
      };
    default:
      if (!lastSyncStatus) {
        return {
          label: 'Ready',
          className:
            'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)]',
        };
      }
      return {
        label: 'Healthy',
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
      };
  }
}

export function IndexingStatusPage() {
  const [windowValue, setWindowValue] = useState('24h');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showActivities, setShowActivities] = useState(false);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [banner, setBanner] = useState(null);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const refreshTimerRef = useRef(null);

  const overviewQuery = useIndexingOverviewQuery(windowValue);
  const syncMutation = useSyncConnectorConfigMutation();
  const updateMutation = useUpdateConnectorConfigMutation();
  const deleteMutation = useDeleteConnectorConfigMutation();

  const overview = overviewQuery.data?.data;
  const rows = useMemo(() => overview?.connectors ?? [], [overview]);

  const bucketCounts = useMemo(() => {
    const counts = { all: rows.length, healthy: 0, running: 0, paused: 0, failed: 0 };
    rows.forEach((row) => {
      const bucket = resolveConnectorBucket(row);
      counts[bucket] += 1;
    });
    return counts;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((row) => {
      const bucket = resolveConnectorBucket(row);
      if (statusFilter !== 'all' && bucket !== statusFilter) return false;
      if (!q) return true;
      const meta = getConnectorCatalogMeta(row.config.connector_type);
      return (
        row.config.name.toLowerCase().includes(q) ||
        meta.title.toLowerCase().includes(q) ||
        (row.knowledge_base_name || '').toLowerCase().includes(q)
      );
    });
  }, [rows, searchTerm, statusFilter]);

  const isLivePolling = Boolean(
    overview && (overview.running_connectors > 0 || overview.pending_docs_count > 0)
  );

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSyncNow = async (cfg) => {
    try {
      await syncMutation.mutateAsync(cfg.id);
      setBanner({ type: 'success', text: `Queued manual sync for "${cfg.name}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to trigger connector sync.' });
    }
  };

  const handleToggleEnabled = async (cfg) => {
    try {
      await updateMutation.mutateAsync({
        id: cfg.id,
        payload: { is_enabled: !cfg.is_enabled },
      });
      setBanner({
        type: 'success',
        text: cfg.is_enabled ? `Paused "${cfg.name}".` : `Resumed "${cfg.name}".`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to update connector state.' });
    }
  };

  const handleDelete = async (cfg) => {
    if (confirmDeleteId !== cfg.id) {
      setConfirmDeleteId(cfg.id);
      return;
    }
    try {
      await deleteMutation.mutateAsync(cfg.id);
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: `Deleted connector "${cfg.name}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Failed to delete connector.' });
    }
  };

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const handleRefresh = async () => {
    setJustRefreshed(false);
    try {
      const [res] = await Promise.all([
        overviewQuery.refetch(),
        new Promise((resolve) => setTimeout(resolve, 250)),
      ]);
      if (res?.isError) {
        throw res.error || new Error('Failed to refresh indexing telemetry.');
      }
      setJustRefreshed(true);
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => setJustRefreshed(false), 1800);
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to refresh indexing telemetry.' });
    }
  };

  const lastUpdatedLabel = overviewQuery.dataUpdatedAt
    ? new Date(overviewQuery.dataUpdatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Header matching Onyx IndexingStatusPage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <Activity className="h-5 w-5 text-[var(--theme-primary-05)]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
                Indexing Status
              </h1>
              {isLivePolling && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  Live Polling
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-03)]">
              Real-time connector fleet telemetry, throughput bins, sync queues, and run logs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {lastUpdatedLabel && (
            <span className="hidden text-[11px] text-[var(--text-02)] sm:inline">
              Updated {lastUpdatedLabel}
            </span>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={overviewQuery.isFetching}
            className="cube-btn-secondary text-xs"
          >
            {justRefreshed ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-400">Refreshed</span>
              </>
            ) : (
              <>
                <RefreshCw
                  className={`h-3.5 w-3.5 ${overviewQuery.isFetching ? 'animate-spin' : ''}`}
                />
                <span>{overviewQuery.isFetching ? 'Refreshing...' : 'Refresh'}</span>
              </>
            )}
          </button>

          <Link to={ROUTES.ADMIN_CONNECTORS} className="cube-btn-primary text-xs">
            <Plus className="h-3.5 w-3.5" />
            <span>Add Connector</span>
          </Link>
        </div>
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

      {overviewQuery.isError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
          {overviewQuery.error?.message || 'Unable to load indexing overview.'}
        </div>
      )}

      {/* Overview Card + Optional Slide-in Activities Feed */}
      <div className={`grid gap-4 ${showActivities ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
        <div className={showActivities ? 'lg:col-span-2' : ''}>
          <IndexingOverviewCard
            overview={overview}
            windowValue={windowValue}
            onWindowChange={setWindowValue}
            showActivities={showActivities}
            onToggleActivities={() => setShowActivities((v) => !v)}
            isLoading={overviewQuery.isLoading}
          />
        </div>

        {showActivities && (
          <aside className="flex flex-col rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4 shadow-[var(--shadow-box-01)]">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-01)] pb-2.5">
              <h2 className="text-xs font-semibold tracking-wider text-[var(--text-05)] uppercase">
                Recent Activities
              </h2>
              <button
                type="button"
                onClick={() => setShowActivities(false)}
                aria-label="Close activities panel"
                className="rounded-lg p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-60 flex-1 space-y-2 overflow-y-auto pr-1">
              {(overview?.recent_activity ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-02)]">
                  No connector runs logged yet.
                </p>
              ) : (
                overview.recent_activity.map((act) => {
                  const meta = getConnectorCatalogMeta(act.connector_type);
                  const Icon = meta.icon;
                  return (
                    <div
                      key={act.run_id}
                      className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/60 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.iconColor}`} />
                          <span className="truncate font-semibold text-[var(--text-05)]">
                            {act.connector_name}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                            act.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-400'
                              : act.status === 'running'
                                ? 'bg-sky-500/15 text-sky-400'
                                : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {act.status}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-03)]">
                        <span>
                          +{act.items_synced} synced · {act.items_skipped} skipped
                        </span>
                        <span>{formatRelativeTime(act.started_at)}</span>
                      </div>
                      {act.error_message && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-rose-400">
                          {act.error_message}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-64 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter connectors by name, source, or KB..."
            aria-label="Filter configured connectors"
            className="cube-input py-2 !pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_BUCKETS.map((bucket) => {
            const active = statusFilter === bucket.id;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => setStatusFilter(bucket.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                    : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                {bucket.label}{' '}
                <span className="ml-1 opacity-70">{bucketCounts[bucket.id] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Connector List & Collapsible Rows */}
      {overviewQuery.isLoading ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading connector telemetry...
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="cube-surface flex flex-col items-center justify-center p-10 text-center">
          <Plug className="mb-2 h-8 w-8 text-[var(--text-02)]" />
          <h3 className="text-sm font-semibold text-[var(--text-05)]">
            {rows.length === 0 ? 'No Connectors Configured' : 'No Matching Connectors'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--text-03)]">
            {rows.length === 0
              ? 'Connect Web pages, Google Drive, Notion, GitHub, or Slack to sync documents automatically.'
              : 'Adjust your search query or status filter to inspect other connectors.'}
          </p>
          {rows.length === 0 && (
            <Link to={ROUTES.ADMIN_CONNECTORS} className="cube-btn-primary mt-4 text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Connector</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRows.map((row) => {
            const cfg = row.config;
            const meta = getConnectorCatalogMeta(cfg.connector_type);
            const Icon = meta.icon;
            const bucket = resolveConnectorBucket(row);
            const badge = getStatusBadge(bucket, cfg.last_sync_status);
            const isExpanded = expandedIds.has(cfg.id);

            return (
              <div
                key={cfg.id}
                className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  {/* Left: Expand + Icon + Identity */}
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(cfg.id)}
                      aria-expanded={isExpanded}
                      aria-label={`Toggle details for ${cfg.name}`}
                      className="rounded-lg p-1 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>

                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
                      <Icon className={`h-4.5 w-4.5 ${meta.iconColor}`} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExpand(cfg.id)}
                          className="truncate text-left text-sm font-bold text-[var(--text-05)] hover:underline"
                        >
                          {cfg.name}
                        </button>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {row.knowledge_base_name && (
                          <span className="rounded-full bg-[var(--background-tint-02)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-03)]">
                            KB: {row.knowledge_base_name}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-03)]">
                        <span>{meta.title}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {cfg.sync_interval_minutes
                            ? `Every ${cfg.sync_interval_minutes}m`
                            : 'Manual sync'}
                        </span>
                        <span>
                          Indexed: {row.indexed_docs_count} / {row.docs_count} docs
                          {row.pending_docs_count > 0 ? ` (${row.pending_docs_count} queued)` : ''}
                        </span>
                        {cfg.last_sync_at && (
                          <span>Last sync {formatRelativeTime(cfg.last_sync_at)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSyncNow(cfg)}
                      disabled={syncMutation.isPending}
                      className="cube-btn-secondary px-2.5 py-1.5 text-xs"
                      title="Queue immediate background sync"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          bucket === 'running' ? 'animate-spin text-sky-400' : ''
                        }`}
                      />
                      <span>Sync Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(cfg)}
                      disabled={updateMutation.isPending}
                      className="cube-btn-secondary px-2.5 py-1.5 text-xs"
                      title={cfg.is_enabled ? 'Pause scheduled syncs' : 'Resume scheduled syncs'}
                    >
                      {cfg.is_enabled ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(cfg)}
                      onBlur={() => {
                        if (confirmDeleteId === cfg.id) setConfirmDeleteId(null);
                      }}
                      disabled={deleteMutation.isPending}
                      className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        confirmDeleteId === cfg.id
                          ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                          : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:border-rose-500/40 hover:text-rose-400'
                      }`}
                      title="Delete connector configuration"
                    >
                      {confirmDeleteId === cfg.id ? (
                        <span>Confirm?</span>
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Collapsible Run Telemetry & Error Log */}
                {isExpanded && (
                  <div className="border-t border-[var(--border-01)] bg-[var(--background-tint-01)]/40 px-4 py-3.5">
                    {cfg.last_error && (
                      <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                        <span className="font-semibold">Last Error: </span>
                        {cfg.last_error}
                      </div>
                    )}

                    <h4 className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
                      Recent Sync Runs
                    </h4>

                    {(row.recent_runs ?? []).length === 0 ? (
                      <p className="text-xs text-[var(--text-03)]">
                        No sync runs executed yet. Click &ldquo;Sync Now&rdquo; to ingest documents.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)]">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[var(--border-01)] text-[11px] text-[var(--text-02)]">
                            <tr>
                              <th className="px-3 py-2 font-medium">Trigger</th>
                              <th className="px-3 py-2 font-medium">Status</th>
                              <th className="px-3 py-2 font-medium">Fetched</th>
                              <th className="px-3 py-2 font-medium">Synced</th>
                              <th className="px-3 py-2 font-medium">Skipped</th>
                              <th className="px-3 py-2 font-medium">Started</th>
                              <th className="px-3 py-2 font-medium">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-01)] text-[var(--text-04)]">
                            {row.recent_runs.map((run) => (
                              <tr key={run.id}>
                                <td className="px-3 py-2 capitalize">{run.trigger_type}</td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                      run.status === 'failed'
                                        ? 'bg-rose-500/15 text-rose-400'
                                        : run.status === 'running'
                                          ? 'bg-sky-500/15 text-sky-400'
                                          : 'bg-emerald-500/15 text-emerald-400'
                                    }`}
                                  >
                                    {run.status}
                                  </span>
                                </td>
                                <td className="px-3 py-2">{run.items_fetched}</td>
                                <td className="px-3 py-2">{run.items_synced}</td>
                                <td className="px-3 py-2">{run.items_skipped}</td>
                                <td className="px-3 py-2 text-[var(--text-03)]">
                                  {formatRelativeTime(run.started_at)}
                                </td>
                                <td className="max-w-xs truncate px-3 py-2 text-rose-400">
                                  {run.error_message || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
