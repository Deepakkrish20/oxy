import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useConnectorRunsQuery } from '@/hooks/useKnowledgeBaseQueries';

function formatSyncTime(value) {
  if (!value) return 'Never';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return 'Never';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ScheduledConnectorsPanel({
  configs,
  knowledgeBaseMap,
  syncingConfigId,
  togglingConfigId,
  deletingConfigId,
  onSyncNow,
  onToggleEnabled,
  onDelete,
}) {
  const [expandedRunsId, setExpandedRunsId] = useState(null);
  const runsQuery = useConnectorRunsQuery(expandedRunsId);
  const runs = runsQuery.data?.data?.items || [];

  if (configs.length === 0) {
    return null;
  }

  return (
    <section className="theme-transition onyx-surface p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4.5 w-4.5 text-[var(--theme-primary-05)]" />
          <h3 className="text-sm font-bold text-[var(--text-05)]">
            Saved &amp; Scheduled Connectors ({configs.length})
          </h3>
        </div>
      </div>

      <div className="space-y-3">
        {configs.map((cfg) => {
          const isSyncing = syncingConfigId === cfg.id;
          const isToggling = togglingConfigId === cfg.id;
          const isDeleting = deletingConfigId === cfg.id;
          const showRuns = expandedRunsId === cfg.id;

          return (
            <div key={cfg.id} className="onyx-subsurface p-3.5 text-xs">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[var(--text-05)]">{cfg.name}</span>
                    <span className="rounded-md bg-[var(--theme-primary-01)] px-2 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)] uppercase">
                      {cfg.connector_type}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      &rarr; {knowledgeBaseMap[cfg.knowledge_base_id] || 'Knowledge Base'}
                    </span>
                    {cfg.sync_interval_minutes ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
                        <Clock className="h-3 w-3" />
                        Every {cfg.sync_interval_minutes}m
                      </span>
                    ) : (
                      <span className="rounded-full bg-zinc-200/80 px-2 py-0.5 text-[10px] text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                        Manual only
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Status: <strong className="capitalize">{cfg.last_sync_status}</strong> • Last
                    sync: {formatSyncTime(cfg.last_sync_at)}
                    {cfg.next_sync_at && cfg.is_enabled
                      ? ` • Next: ${formatSyncTime(cfg.next_sync_at)}`
                      : ''}
                  </p>
                  {cfg.last_error && (
                    <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-300">
                      Last error: {cfg.last_error}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => onSyncNow(cfg.id)}
                    className="onyx-btn-primary px-2.5 py-1.5 text-[11px]"
                  >
                    {isSyncing ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    <span>Sync Now</span>
                  </button>

                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => onToggleEnabled(cfg)}
                    title={cfg.is_enabled ? 'Pause schedule' : 'Enable schedule'}
                    className="onyx-btn-secondary px-2.5 py-1.5 text-[11px]"
                  >
                    {cfg.is_enabled ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5 text-amber-500" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Enable</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedRunsId(showRuns ? null : cfg.id)}
                    className="onyx-btn-secondary px-2.5 py-1.5 text-[11px]"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>Runs</span>
                  </button>

                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => onDelete(cfg)}
                    aria-label={`Delete ${cfg.name}`}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {showRuns && (
                <div className="mt-3 border-t border-zinc-200/80 pt-2.5 dark:border-white/[0.07]">
                  {runsQuery.isLoading ? (
                    <span className="text-[11px] text-zinc-500">Loading sync history...</span>
                  ) : runs.length === 0 ? (
                    <span className="text-[11px] text-zinc-500">No sync runs recorded yet.</span>
                  ) : (
                    <div className="space-y-1.5">
                      {runs.map((run) => (
                        <div
                          key={run.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] dark:bg-[#10141a]"
                        >
                          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-200">
                            <CheckCircle2 className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                            {run.trigger_type} &bull; {run.status}
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400">
                            Fetched: {run.items_fetched} &bull; Synced: {run.items_synced} &bull;
                            Skipped: {run.items_skipped} &bull; {formatSyncTime(run.started_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
