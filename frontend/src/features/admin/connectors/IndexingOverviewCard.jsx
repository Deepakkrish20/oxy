import { Activity, BarChart3, CheckCircle2, Clock, PauseCircle, AlertTriangle } from 'lucide-react';

const WINDOW_OPTIONS = [
  { value: '1h', label: '1h' },
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
];

export function IndexingOverviewCard({
  overview,
  windowValue,
  onWindowChange,
  showActivities,
  onToggleActivities,
  isLoading,
}) {
  const bins = overview?.throughput_bins ?? [];
  const maxVal = Math.max(
    1,
    ...bins.map((b) => Number(b.docs_synced || 0) + Number(b.docs_skipped || 0))
  );

  const totalWindowSynced = bins.reduce((acc, b) => acc + Number(b.docs_synced || 0), 0);
  const totalWindowSkipped = bins.reduce((acc, b) => acc + Number(b.docs_skipped || 0), 0);
  const totalWindowFailedRuns = bins.reduce((acc, b) => acc + Number(b.failed_runs || 0), 0);

  return (
    <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-[var(--shadow-box-01)]">
      {/* Top Stat Figures + Controls (Onyx OverviewCard pattern) */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-01)] pb-4">
        <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-5">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Active</span>
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-05)]">
              {isLoading ? '—' : overview?.active_connectors ?? 0}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)]">
              <BarChart3 className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
              <span>Docs Indexed</span>
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-05)]">
              {isLoading ? '—' : (overview?.total_docs_indexed ?? 0).toLocaleString()}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)]">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              <span>Queued / Running</span>
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-05)]">
              {isLoading
                ? '—'
                : (overview?.pending_docs_count ?? 0) + (overview?.running_connectors ?? 0)}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)]">
              <PauseCircle className="h-3.5 w-3.5 text-[var(--text-02)]" />
              <span>Paused</span>
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-05)]">
              {isLoading ? '—' : overview?.paused_connectors ?? 0}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)]">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              <span>Failing</span>
            </div>
            <div className="mt-1 text-xl font-bold text-[var(--text-05)]">
              {isLoading ? '—' : overview?.failing_connectors ?? 0}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-0.5">
            {WINDOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onWindowChange(opt.value)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  windowValue === opt.value
                    ? 'bg-[var(--background-neutral-00)] text-[var(--text-05)] shadow-xs'
                    : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleActivities}
            aria-pressed={showActivities}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              showActivities
                ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-04)] hover:text-[var(--text-05)]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Activities</span>
          </button>
        </div>
      </div>

      {/* Throughput Bar Chart */}
      <div className="mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-[var(--text-03)]">
            <span className="font-semibold text-[var(--text-05)]">Sync Throughput</span>
            <span>Synced: {totalWindowSynced.toLocaleString()}</span>
            <span>Skipped: {totalWindowSkipped.toLocaleString()}</span>
            {totalWindowFailedRuns > 0 && (
              <span className="text-rose-400">Failed runs: {totalWindowFailedRuns}</span>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[var(--text-03)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-[var(--theme-primary-05)]" />
              Synced
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-[var(--text-02)]/50" />
              Skipped
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-xs bg-rose-500" />
              Error
            </span>
          </div>
        </div>

        <div className="flex h-28 items-end gap-1.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/60 px-3 pt-4 pb-2">
          {bins.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center text-xs text-[var(--text-02)]">
              No sync telemetry recorded in this time window.
            </div>
          ) : (
            bins.map((bin) => {
              const synced = Number(bin.docs_synced || 0);
              const skipped = Number(bin.docs_skipped || 0);
              const failedRuns = Number(bin.failed_runs || 0);
              const total = synced + skipped;
              const syncedPct = Math.round((synced / maxVal) * 100);
              const skippedPct = Math.round((skipped / maxVal) * 100);
              const hasActivity = total > 0 || failedRuns > 0;

              return (
                <div
                  key={bin.label}
                  title={`${bin.label} — Synced: ${synced}, Skipped: ${skipped}, Failed runs: ${failedRuns}`}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                >
                  <div className="flex w-full max-w-7 flex-1 flex-col justify-end overflow-hidden rounded-t-sm">
                    {failedRuns > 0 && (
                      <div className="mb-0.5 h-1.5 w-full rounded-xs bg-rose-500" />
                    )}
                    {skipped > 0 && (
                      <div
                        style={{ height: `${Math.max(8, skippedPct)}%` }}
                        className="w-full bg-[var(--text-02)]/50 transition-all"
                      />
                    )}
                    {synced > 0 ? (
                      <div
                        style={{ height: `${Math.max(10, syncedPct)}%` }}
                        className="w-full rounded-t-xs bg-[var(--theme-primary-05)] transition-all group-hover:brightness-110"
                      />
                    ) : !hasActivity ? (
                      <div className="h-0.5 w-full rounded-full bg-[var(--border-01)]" />
                    ) : null}
                  </div>
                  <span className="truncate text-[10px] text-[var(--text-02)]">{bin.label}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
