import { useState } from 'react';
import {
  Activity,
  Bot,
  Coins,
  Loader2,
  MessageSquare,
  ThumbsDown,
  ThumbsUp,
  Zap,
} from 'lucide-react';
import { usePersonalUsageQuery } from '@/hooks/useUsageQueries';

const WINDOW_DAYS = [
  { value: 7, label: '7d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
];

export function PersonalUsagePage() {
  const [days, setDays] = useState(30);
  const usageQuery = usePersonalUsageQuery(days);
  const report = usageQuery.data?.data;

  const series = report?.daily_series || [];
  const maxTokens = Math.max(1, ...series.map((d) => d.total_tokens || 0));
  const totalFeedback = (report?.thumbs_up || 0) + (report?.thumbs_down || 0);
  const positivePct =
    totalFeedback > 0 ? Math.round(((report?.thumbs_up || 0) / totalFeedback) * 100) : 100;

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Personal Token Usage
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Inspect your personal conversation counts, token consumption, estimated spend, and agent usage.
            </p>
          </div>
        </div>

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
      </div>

      {usageQuery.isLoading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--text-03)]" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-03)]">
                <MessageSquare className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                <span>Messages Sent</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">
                {(report?.total_messages || 0).toLocaleString()}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-03)]">
                Across {report?.total_conversations || 0} sessions
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-03)]">
                <Zap className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                <span>Total Tokens</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">
                {(report?.total_tokens || 0).toLocaleString()}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-03)]">
                {(report?.total_prompt_tokens || 0).toLocaleString()} in ·{' '}
                {(report?.total_completion_tokens || 0).toLocaleString()} out
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-03)]">
                <Coins className="h-3.5 w-3.5 text-amber-400" />
                <span>Estimated Spend</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">
                ${Number(report?.estimated_cost_usd || 0).toFixed(4)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-03)]">Last {days} days</div>
            </div>

            <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-03)]">
                <ThumbsUp className="h-3.5 w-3.5 text-emerald-400" />
                <span>Response Feedback</span>
              </div>
              <div className="mt-2 text-2xl font-bold text-[var(--text-05)]">{positivePct}%</div>
              <div className="mt-1 flex items-center gap-3 text-[11px] text-[var(--text-03)]">
                <span className="inline-flex items-center gap-1">
                  <ThumbsUp className="h-3 w-3 text-emerald-400" />
                  {report?.thumbs_up || 0}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ThumbsDown className="h-3 w-3 text-rose-400" />
                  {report?.thumbs_down || 0}
                </span>
              </div>
            </div>
          </div>

          <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-05)]">Daily Token Consumption</h2>
              <span className="text-[11px] text-[var(--text-03)]">Last {days} days</span>
            </div>
            {series.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-[var(--border-01)] text-xs text-[var(--text-03)]">
                No personal token usage recorded during this window yet.
              </div>
            ) : (
              <div className="flex h-40 items-end gap-1.5 pt-4">
                {series.map((day) => {
                  const pct = Math.max(4, Math.round(((day.total_tokens || 0) / maxTokens) * 100));
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.total_tokens} tokens (${day.messages} messages)`}
                      className="group flex flex-1 flex-col items-center gap-1"
                    >
                      <div className="flex h-32 w-full items-end">
                        <div
                          style={{ height: `${pct}%` }}
                          className="w-full rounded-t-md bg-[var(--theme-primary-05)]/80 transition group-hover:bg-[var(--theme-primary-05)]"
                        />
                      </div>
                      <span className="text-[9px] text-[var(--text-03)]">
                        {String(day.date).slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[var(--theme-primary-05)]" />
              <h2 className="text-sm font-semibold text-[var(--text-05)]">Usage by AI Agent</h2>
            </div>
            {(report?.by_agent || []).length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-01)] py-6 text-center text-xs text-[var(--text-03)]">
                No specialized agent messages recorded in this period.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-01)]">
                {report.by_agent.map((item) => (
                  <div
                    key={item.agent_id || item.agent_name}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="font-medium text-[var(--text-05)]">{item.agent_name}</span>
                    <div className="flex items-center gap-4 text-[var(--text-03)]">
                      <span>{item.messages} msgs</span>
                      <span className="font-mono text-[var(--text-04)]">
                        {(item.total_tokens || 0).toLocaleString()} tokens
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
