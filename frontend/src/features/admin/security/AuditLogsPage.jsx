import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  History,
  Loader2,
  RefreshCw,
  Search,
  Shield,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { formatRelativeTime } from '@/features/chat/components/sourceFormatters';
import {
  useAuditLogsQuery,
  useAuditStreamStatusQuery,
} from '@/hooks/useSecurityAuditQueries';
import { securityAuditService } from '@/services/securityAuditService';

const CATEGORY_LABELS = {
  all: 'All Categories',
  authentication: 'Authentication',
  user_and_group_management: 'Users & Groups',
  configuration: 'Configuration',
  credential_access: 'Credential Access',
  data_export: 'Data Export',
  chat: 'Chat Activity',
  search: 'Search',
  llm_gateway: 'LLM Gateway',
  file_download: 'File Download',
};

const WINDOW_DAYS = [
  { value: 1, label: '24h' },
  { value: 7, label: '7d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
];

const PAGE_SIZE = 25;

export function AuditLogsPage() {
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [days, setDays] = useState(30);
  const [offset, setOffset] = useState(0);
  const [expandedId, setExpandedId] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const statusQuery = useAuditStreamStatusQuery();
  const logsQuery = useAuditLogsQuery({
    category,
    status: statusFilter,
    q: searchTerm.trim(),
    days,
    limit: PAGE_SIZE,
    offset,
  });

  const streamStatus = statusQuery.data?.data;
  const logBundle = logsQuery.data?.data;
  const items = logBundle?.items || [];
  const total = logBundle?.total || 0;

  const handleExportCsv = async () => {
    setDownloading(true);
    try {
      const blob = await securityAuditService.exportAuditLogsCsv({
        category,
        status: statusFilter,
        q: searchTerm.trim(),
        days,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cube-audit-logs-${days}d.csv`;
      link.click();
      URL.revokeObjectURL(url);
      logsQuery.refetch();
      statusQuery.refetch();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Security Audit Logs
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Immutable tenant-isolated event log tracking authentication, RBAC mutations, credentials, and configuration updates.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={ROUTES.ADMIN_SECURITY}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Hardening Policy</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              logsQuery.refetch();
              statusQuery.refetch();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${logsQuery.isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--theme-primary-05)] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Audit Stream Health Card matching Onyx AuditStreamStatusCard */}
      <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-05)]">
                Audit Stream Telemetry (Last 24h)
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  streamStatus?.enabled
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : 'border border-amber-500/30 bg-amber-500/10 text-amber-400'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {streamStatus?.enabled ? 'JSON Stream Active' : 'Stream Paused'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-03)]">
              Format: <code className="font-mono">{streamStatus?.log_format || 'json'}</code> ·
              Retention: {streamStatus?.retention_days ?? 90} days ·{' '}
              {(streamStatus?.total_events_24h || 0).toLocaleString()} events in last 24h
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] p-0.5 text-xs">
            {WINDOW_DAYS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setDays(opt.value);
                  setOffset(0);
                }}
                className={`rounded-lg px-3 py-1 font-medium ${
                  days === opt.value
                    ? 'bg-[var(--theme-primary-05)] text-white'
                    : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {(streamStatus?.classes || []).slice(0, 5).map((entry) => (
            <div
              key={entry.event_class}
              className="rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] p-3"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[11px] font-semibold text-[var(--text-05)]">
                  {CATEGORY_LABELS[entry.event_class] || entry.event_class}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    entry.enabled ? 'bg-emerald-400' : 'bg-[var(--text-02)]'
                  }`}
                />
              </div>
              <div className="mt-1.5 text-lg font-bold text-[var(--text-05)]">
                {entry.events_last_24h}
              </div>
              <div className="text-[10px] text-[var(--text-03)]">
                {entry.last_event_at ? `Last ${formatRelativeTime(entry.last_event_at)}` : 'No events in 24h'}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-03)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setOffset(0);
            }}
            placeholder="Filter by actor email, action, resource, or X-Request-ID..."
            className="cube-input pl-9 text-xs"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setOffset(0);
          }}
          className="cube-input w-48 text-xs"
        >
          {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setOffset(0);
          }}
          className="cube-input w-36 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="success">Success</option>
          <option value="denied">Denied</option>
          <option value="failed">Failed</option>
        </select>
      </section>

      {/* Event Table */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)]">
        {logsQuery.isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--text-03)]" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center text-xs text-[var(--text-03)]">
            No audit events match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-01)] bg-[var(--background-neutral-01)] text-[11px] font-semibold text-[var(--text-03)]">
                <tr>
                  <th className="w-8 px-3 py-3" />
                  <th className="px-3 py-3">Timestamp</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Actor</th>
                  <th className="px-3 py-3">Resource</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-01)]">
                {items.map((ev) => {
                  const isOpen = expandedId === ev.id;
                  const statusClass =
                    ev.status === 'success'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : ev.status === 'denied'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/30';

                  return (
                    <Fragment key={ev.id}>
                      <tr
                        onClick={() => setExpandedId(isOpen ? null : ev.id)}
                        className="cursor-pointer transition-colors hover:bg-[var(--background-neutral-01)]/60"
                      >
                        <td className="px-3 py-3 text-[var(--text-03)]">
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-[11px] text-[var(--text-03)]">
                          {new Date(ev.created_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-3">
                          <code className="rounded bg-[var(--background-neutral-01)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-05)]">
                            {ev.action}
                          </code>
                        </td>
                        <td className="px-3 py-3 text-[11px] text-[var(--text-04)]">
                          {CATEGORY_LABELS[ev.category] || ev.category}
                        </td>
                        <td className="px-3 py-3 text-[11px] font-medium text-[var(--text-05)]">
                          {ev.actor_email}
                        </td>
                        <td className="px-3 py-3 text-[11px] text-[var(--text-03)]">
                          {ev.resource_type}
                          {ev.resource_id ? ` · ${ev.resource_id.slice(0, 12)}` : ''}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${statusClass}`}
                          >
                            {ev.status}
                          </span>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-[var(--background-neutral-01)]/40">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="grid gap-3 text-[11px] sm:grid-cols-2">
                              <div>
                                <div className="font-semibold text-[var(--text-04)]">
                                  Trace Metadata
                                </div>
                                <div className="mt-1 space-y-1 font-mono text-[var(--text-03)]">
                                  <div>Event ID: {ev.id}</div>
                                  <div>Request ID: {ev.request_id || '—'}</div>
                                  <div>IP Address: {ev.ip_address || '—'}</div>
                                  <div>Resource ID: {ev.resource_id || '—'}</div>
                                </div>
                              </div>
                              <div>
                                <div className="font-semibold text-[var(--text-04)]">
                                  Payload Details
                                </div>
                                <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2 font-mono text-[10px] text-[var(--text-04)]">
                                  {JSON.stringify(ev.details_json || {}, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex items-center justify-between border-t border-[var(--border-01)] px-4 py-3 text-xs text-[var(--text-03)]">
            <span>
              Showing {offset + 1}–{Math.min(offset + items.length, total)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="rounded-lg border border-[var(--border-01)] px-2.5 py-1 text-xs disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={offset + items.length >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="rounded-lg border border-[var(--border-01)] px-2.5 py-1 text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
