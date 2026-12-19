import { useState } from 'react';
import {
  BarChart3,
  Bot,
  Download,
  Loader2,
  MessageSquare,
  ThumbsDown,
  ThumbsUp,
  Users,
  Zap,
} from 'lucide-react';
import { useAdminUsageQuery } from '@/hooks/useUsageQueries';
import { usageService } from '@/services/usageService';

const WINDOW_DAYS = [
  { value: 7, label: '7d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
];

export function WorkspaceUsagePage() {
  const [days, setDays] = useState(30);
  const [downloading, setDownloading] = useState(false);

  const usageQuery = useAdminUsageQuery(days);
  const report = usageQuery.data?.data;
  const series = report?.daily_series || [];
  const maxMsgs = Math.max(1, ...series.map((d) => d.messages || 0));

  const totalFeedback = (report?.thumbs_up || 0) + (report?.thumbs_down || 0);
  const positivePct =
    totalFeedback > 0 ? Math.round(((report?.thumbs_up || 0) / totalFeedback) * 100) : 100;

  const handleExportCsv = async () => {
    setDownloading(true);
    try {
      const blob = await usageService.exportAdminUsageCsv(days);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cube-workspace-usage-${days}d.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Workspace Usage &amp; Analytics
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Track message volume, token consumption, feedback quality, and per-user activity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-0.5 text-xs">
            {WINDOW_DAYS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDays(opt.value)}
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

          <button
            type="button"
            disabled={downloading}
            onClick={handleExportCsv}
            className="cube-btn-secondary text-xs"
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

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-03)]">
            <MessageSquare className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
            <span>Assistant Replies</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-[var(--text-05)]">
            {(report?.total_messages || 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-02)]">
            Across {report?.total_conversations || 0} chats
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-03)]">
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            <span>Total Tokens</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-[var(--text-05)]">
            {(report?.total_tokens || 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-02)]">
            Est. ${(report?.estimated_cost_usd || 0).toFixed(4)}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-03)]">
            <Users className="h-3.5 w-3.5 text-sky-400" />
            <span>Active Users</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-[var(--text-05)]">
            {report?.active_users || 0}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-02)]">Last {days} days</div>
        </div>

        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-03)]">
            <ThumbsUp className="h-3.5 w-3.5 text-emerald-400" />
            <span>Feedback Satisfaction</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-400">{positivePct}%</div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-02)]">
            <span className="inline-flex items-center gap-0.5">
              <ThumbsUp className="h-2.5 w-2.5" /> {report?.thumbs_up || 0}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <ThumbsDown className="h-2.5 w-2.5" /> {report?.thumbs_down || 0}
            </span>
          </div>
        </div>
      </div>

      {/* Daily Messages Bar Chart */}
      <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-[var(--shadow-box-01)]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-05)]">Daily Message Volume</h2>
          <span className="text-[11px] text-[var(--text-03)]">Rolling {days}-day window</span>
        </div>

        <div className="flex h-36 items-end gap-1 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 px-3 pt-4 pb-2">
          {series.map((pt) => {
            const pct = Math.round(((pt.messages || 0) / maxMsgs) * 100);
            return (
              <div
                key={pt.date}
                title={`${pt.date}: ${pt.messages} replies, ${pt.total_tokens.toLocaleString()} tokens`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <div className="flex w-full flex-1 flex-col justify-end">
                  {pt.messages > 0 ? (
                    <div
                      style={{ height: `${Math.max(8, pct)}%` }}
                      className="w-full rounded-t-xs bg-[var(--theme-primary-05)] transition-all group-hover:brightness-125"
                    />
                  ) : (
                    <div className="h-0.5 w-full bg-[var(--border-01)]" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {series.length > 0 && (
          <div className="mt-1.5 flex justify-between text-[10px] text-[var(--text-02)]">
            <span>{series[0].date}</span>
            <span>{series[series.length - 1].date}</span>
          </div>
        )}
      </section>

      {/* Agents Breakdown & Per-User Usage Table */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Bot className="h-4 w-4 text-[var(--theme-primary-04)]" />
            <h2 className="text-sm font-bold text-[var(--text-05)]">Messages by Agent</h2>
          </div>

          {(report?.by_agent || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-03)]">No agent activity yet.</p>
          ) : (
            <div className="space-y-2.5">
              {report.by_agent.map((ag, idx) => (
                <div
                  key={`${ag.agent_id || 'default'}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/40 px-3 py-2 text-xs"
                >
                  <span className="truncate font-semibold text-[var(--text-05)]">
                    {ag.agent_name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-[var(--text-03)]">
                    {ag.messages} msgs · {ag.total_tokens.toLocaleString()} tok
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] lg:col-span-2">
          <div className="border-b border-[var(--border-01)] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[var(--text-05)]">Per-User Token Usage</h2>
          </div>

          {(report?.by_user || []).length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--text-03)]">
              No member usage logged in this date range yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-01)] text-[11px] text-[var(--text-02)] uppercase">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Member</th>
                    <th className="px-4 py-2.5 font-semibold">Replies</th>
                    <th className="px-4 py-2.5 font-semibold">Tokens</th>
                    <th className="px-4 py-2.5 font-semibold">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-01)]">
                  {report.by_user.map((u) => (
                    <tr key={u.user_id} className="hover:bg-[var(--background-tint-01)]/40">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[var(--text-05)]">{u.full_name}</div>
                        <div className="text-[11px] text-[var(--text-03)]">{u.email}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono">{u.messages}</td>
                      <td className="px-4 py-2.5 font-mono">{u.total_tokens.toLocaleString()}</td>
                      <td className="px-4 py-2.5 font-mono text-emerald-400">
                        ${u.estimated_cost_usd.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
