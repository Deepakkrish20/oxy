import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  Save,
  ShieldAlert,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  useSpendingLimitsQuery,
  useUpdateSpendingLimitsMutation,
} from '@/hooks/useUsageQueries';

const PERIODS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

function BudgetBar({ usedTokens, tokenLimit }) {
  const pct =
    tokenLimit > 0 ? Math.min(100, Math.round((Number(usedTokens || 0) / tokenLimit) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[11px] text-[var(--text-03)]">
        <span>{(usedTokens || 0).toLocaleString()} tokens used</span>
        <span>
          {tokenLimit > 0 ? `${tokenLimit.toLocaleString()} token limit (${pct}%)` : 'Unlimited'}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--background-tint-02)]">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full transition-all ${
            pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-400' : 'bg-[var(--theme-primary-05)]'
          }`}
        />
      </div>
    </div>
  );
}

export function SpendingLimitsPage() {
  const limitsQuery = useSpendingLimitsQuery();
  const updateMutation = useUpdateSpendingLimitsMutation();

  const [tab, setTab] = useState('workspace');
  const [draft, setDraft] = useState(null);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (limitsQuery.data?.data) {
      setDraft(limitsQuery.data.data);
    }
  }, [limitsQuery.data]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!draft) return;
    try {
      await updateMutation.mutateAsync({
        enforce_limits: Boolean(draft.enforce_limits),
        workspace_pool: {
          ...draft.workspace_pool,
          limit_usd: Number(draft.workspace_pool.limit_usd || 0),
          token_limit: Number(draft.workspace_pool.token_limit || 0),
        },
        per_user_default: {
          ...draft.per_user_default,
          limit_usd: Number(draft.per_user_default.limit_usd || 0),
          token_limit: Number(draft.per_user_default.token_limit || 0),
        },
        group_limits: (draft.group_limits || []).map((g) => ({
          ...g,
          limit_usd: Number(g.limit_usd || 0),
          token_limit: Number(g.token_limit || 0),
        })),
      });
      setBanner({ type: 'success', text: 'Spending and token rate limits saved.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to save spending limits.',
      });
    }
  };

  const updateRule = (sectionKey, field, val) => {
    setDraft((prev) => ({
      ...prev,
      [sectionKey]: {
        ...prev[sectionKey],
        [field]: val,
      },
    }));
  };

  const updateGroupRule = (groupId, field, val) => {
    setDraft((prev) => ({
      ...prev,
      group_limits: (prev.group_limits || []).map((g) =>
        g.group_id === groupId ? { ...g, [field]: val } : g
      ),
    }));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      {/* Header matching Onyx SpendingLimitsPage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Spending Limits
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Enforce monthly, weekly, or daily token and spend quotas across the workspace, users, and groups.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={!draft || updateMutation.isPending}
          className="cube-btn-primary text-xs"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>Save Limits</span>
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
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss notice">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!draft ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading spending policy...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          {/* Global Enforcement Switch + Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={Boolean(draft.enforce_limits)}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, enforce_limits: e.target.checked }))
                }
                className="h-4 w-4 accent-[var(--theme-primary-05)]"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-05)]">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                  <span>Enforce Active Quotas in AI Chat</span>
                </div>
                <div className="text-[11px] text-[var(--text-03)]">
                  Automatically reject chat turns once enabled workspace or per-user caps are exceeded.
                </div>
              </div>
            </label>

            <div className="inline-flex rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('workspace')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-medium ${
                  tab === 'workspace'
                    ? 'bg-[var(--background-neutral-00)] text-[var(--text-05)]'
                    : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Workspace Limits</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('groups')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-medium ${
                  tab === 'groups'
                    ? 'bg-[var(--background-neutral-00)] text-[var(--text-05)]'
                    : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Group Limits ({draft.group_limits?.length || 0})</span>
              </button>
            </div>
          </div>

          {tab === 'workspace' ? (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Workspace Shared Pool Card */}
              <div className="space-y-4 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[var(--theme-primary-04)]" />
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-05)]">
                        Shared Workspace Pool
                      </h2>
                      <p className="text-[11px] text-[var(--text-03)]">
                        Organization-wide combined cap.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.workspace_pool.enabled)}
                    onChange={(e) => updateRule('workspace_pool', 'enabled', e.target.checked)}
                    aria-label="Enable workspace pool limit"
                    className="h-4 w-4 accent-[var(--theme-primary-05)]"
                  />
                </div>

                <BudgetBar
                  usedTokens={draft.workspace_pool.used_tokens}
                  tokenLimit={draft.workspace_pool.token_limit}
                />

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-03)]">
                      Token Cap
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draft.workspace_pool.token_limit}
                      onChange={(e) =>
                        updateRule('workspace_pool', 'token_limit', Number(e.target.value))
                      }
                      className="cube-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-03)]">
                      USD Cap ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.workspace_pool.limit_usd}
                      onChange={(e) =>
                        updateRule('workspace_pool', 'limit_usd', Number(e.target.value))
                      }
                      className="cube-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-03)]">Period</label>
                    <select
                      value={draft.workspace_pool.period}
                      onChange={(e) => updateRule('workspace_pool', 'period', e.target.value)}
                      className="cube-input text-xs"
                    >
                      {PERIODS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Per-User Default Limit Card */}
              <div className="space-y-4 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-sky-400" />
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-05)]">Per-User Default</h2>
                      <p className="text-[11px] text-[var(--text-03)]">
                        Applies individually to every team member.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.per_user_default.enabled)}
                    onChange={(e) => updateRule('per_user_default', 'enabled', e.target.checked)}
                    aria-label="Enable per-user default limit"
                    className="h-4 w-4 accent-[var(--theme-primary-05)]"
                  />
                </div>

                <BudgetBar
                  usedTokens={draft.per_user_default.used_tokens}
                  tokenLimit={draft.per_user_default.token_limit}
                />

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-03)]">
                      Token Cap
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draft.per_user_default.token_limit}
                      onChange={(e) =>
                        updateRule('per_user_default', 'token_limit', Number(e.target.value))
                      }
                      className="cube-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-03)]">
                      USD Cap ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.per_user_default.limit_usd}
                      onChange={(e) =>
                        updateRule('per_user_default', 'limit_usd', Number(e.target.value))
                      }
                      className="cube-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[var(--text-03)]">Period</label>
                    <select
                      value={draft.per_user_default.period}
                      onChange={(e) => updateRule('per_user_default', 'period', e.target.value)}
                      className="cube-input text-xs"
                    >
                      {PERIODS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {(draft.group_limits || []).length === 0 ? (
                <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
                  No User Groups defined yet. Create User Groups under Admin Permissions to assign group budgets.
                </div>
              ) : (
                draft.group_limits.map((grp) => (
                  <div
                    key={grp.group_id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={Boolean(grp.enabled)}
                        onChange={(e) =>
                          updateGroupRule(grp.group_id, 'enabled', e.target.checked)
                        }
                        className="h-4 w-4 accent-[var(--theme-primary-05)]"
                      />
                      <div>
                        <div className="text-sm font-bold text-[var(--text-05)]">
                          {grp.group_name}
                        </div>
                        <div className="text-[11px] text-[var(--text-03)]">
                          Group rate cap per rolling window
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={grp.token_limit}
                        onChange={(e) =>
                          updateGroupRule(grp.group_id, 'token_limit', Number(e.target.value))
                        }
                        aria-label={`Token limit for ${grp.group_name}`}
                        className="cube-input w-32 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={grp.limit_usd}
                        onChange={(e) =>
                          updateGroupRule(grp.group_id, 'limit_usd', Number(e.target.value))
                        }
                        aria-label={`USD limit for ${grp.group_name}`}
                        className="cube-input w-24 text-xs"
                      />
                      <select
                        value={grp.period}
                        onChange={(e) =>
                          updateGroupRule(grp.group_id, 'period', e.target.value)
                        }
                        className="cube-input w-28 text-xs"
                      >
                        {PERIODS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </form>
      )}
    </div>
  );
}
