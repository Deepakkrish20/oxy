import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Loader2,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { formatRelativeTime } from '@/features/chat/components/sourceFormatters';
import { useAgentsQuery } from '@/hooks/useAgentQueries';
import {
  useAutomationsQuery,
  useCreateAutomationMutation,
  useDeleteAutomationMutation,
  useRunAutomationNowMutation,
  useUpdateAutomationMutation,
} from '@/hooks/useAutomationQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';

const CADENCE_OPTIONS = [
  { value: 60, label: 'Hourly (60m)' },
  { value: 360, label: 'Every 6 Hours' },
  { value: 1440, label: 'Daily (24h)' },
  { value: 10080, label: 'Weekly (7d)' },
];

export function ScheduledAutomationsPage() {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [agentId, setAgentId] = useState('');
  const [selectedKbIds, setSelectedKbIds] = useState([]);
  const [intervalMinutes, setIntervalMinutes] = useState(1440);
  const [deepResearch, setDeepResearch] = useState(false);
  const [runningId, setRunningId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [banner, setBanner] = useState(null);

  const automationsQuery = useAutomationsQuery();
  const agentsQuery = useAgentsQuery();
  const kbsQuery = useKnowledgeBasesQuery();
  const createMutation = useCreateAutomationMutation();
  const updateMutation = useUpdateAutomationMutation();
  const runNowMutation = useRunAutomationNowMutation();
  const deleteMutation = useDeleteAutomationMutation();

  const automations = useMemo(() => automationsQuery.data?.data || [], [automationsQuery.data]);
  const agents = useMemo(() => agentsQuery.data?.data?.items || [], [agentsQuery.data]);
  const kbs = useMemo(() => kbsQuery.data?.data?.items || [], [kbsQuery.data]);

  const toggleKb = (id) => {
    setSelectedKbIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await createMutation.mutateAsync({
        name: name.trim(),
        prompt: prompt.trim(),
        agent_id: agentId || null,
        knowledge_base_ids: selectedKbIds,
        deep_research: deepResearch,
        interval_minutes: Number(intervalMinutes),
        is_enabled: true,
      });
      setShowModal(false);
      setName('');
      setPrompt('');
      setAgentId('');
      setSelectedKbIds([]);
      setDeepResearch(false);
      setBanner({ type: 'success', text: `Created scheduled automation "${name.trim()}".` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to schedule automation.',
      });
    }
  };

  const handleRunNow = async (item) => {
    setRunningId(item.id);
    try {
      const res = await runNowMutation.mutateAsync(item.id);
      const ok = res?.data?.last_status === 'succeeded';
      setBanner({
        type: ok ? 'success' : 'error',
        text: ok
          ? `Completed "${item.name}" and saved briefing to chat history.`
          : res?.data?.last_error || `Automation "${item.name}" failed.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to execute automation.' });
    } finally {
      setRunningId(null);
    }
  };

  const handleToggle = async (item) => {
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        payload: { is_enabled: !item.is_enabled },
      });
      setBanner({
        type: 'success',
        text: item.is_enabled ? `Paused "${item.name}".` : `Resumed "${item.name}".`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update schedule.' });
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
      setBanner({ type: 'error', text: err?.message || 'Failed to delete automation.' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Scheduled Automations
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Configure recurring AI briefings, incident digests, and scheduled research pipelines.
            </p>
          </div>
        </div>

        <button type="button" onClick={() => setShowModal(true)} className="cube-btn-primary text-xs">
          <Plus className="h-3.5 w-3.5" />
          <span>New Schedule</span>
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
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss notification">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {automationsQuery.isLoading ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading scheduled automations...
        </div>
      ) : automations.length === 0 ? (
        <div className="cube-surface flex flex-col items-center justify-center p-10 text-center">
          <CalendarClock className="mb-2 h-8 w-8 text-[var(--text-02)]" />
          <h3 className="text-sm font-semibold text-[var(--text-05)]">
            No Scheduled Automations Yet
          </h3>
          <p className="mt-1 max-w-md text-xs text-[var(--text-03)]">
            Automate recurring knowledge digests or Deep Research runs every hour, day, or week.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="cube-btn-primary mt-4 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create First Automation</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {automations.map((item) => {
            const cadenceLabel =
              CADENCE_OPTIONS.find((c) => c.value === item.interval_minutes)?.label ||
              `Every ${item.interval_minutes}m`;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4 shadow-[var(--shadow-box-01)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--text-05)]">{item.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          !item.is_enabled
                            ? 'bg-[var(--background-tint-02)] text-[var(--text-03)]'
                            : item.last_status === 'failed'
                              ? 'bg-rose-500/15 text-rose-400'
                              : item.last_status === 'succeeded'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-sky-500/15 text-sky-400'
                        }`}
                      >
                        {!item.is_enabled ? 'Paused' : item.last_status || 'Scheduled'}
                      </span>
                      <span className="rounded-md bg-[var(--background-tint-01)] px-2 py-0.5 text-[10px] text-[var(--text-03)]">
                        {cadenceLabel}
                      </span>
                      {item.deep_research && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                          <GitBranch className="h-3 w-3" />
                          <span>Deep Research</span>
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs text-[var(--text-04)]">{item.prompt}</p>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-03)]">
                      {item.last_run_at && <span>Last run {formatRelativeTime(item.last_run_at)}</span>}
                      {item.last_conversation_id && (
                        <Link
                          to={`${ROUTES.CHAT}?conversation=${item.last_conversation_id}`}
                          className="inline-flex items-center gap-1 font-medium text-[var(--theme-primary-04)] hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Open Last Briefing Thread</span>
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={runningId === item.id}
                      onClick={() => handleRunNow(item)}
                      className="cube-btn-secondary px-2.5 py-1 text-xs"
                    >
                      {runningId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                      <span>Run Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className="cube-btn-secondary px-2.5 py-1 text-xs"
                    >
                      {item.is_enabled ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Resume</span>
                        </>
                      )}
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

                {item.last_error && (
                  <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                    {item.last_error}
                  </div>
                )}

                {item.last_output_summary && !item.last_error && (
                  <div className="mt-3 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3 text-xs text-[var(--text-04)]">
                    <div className="mb-1 text-[10px] font-semibold text-[var(--text-02)] uppercase">
                      Latest Briefing Output
                    </div>
                    <p className="line-clamp-3 whitespace-pre-wrap">{item.last_output_summary}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Scheduled Automation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-01)] pb-3">
              <h2 className="text-base font-bold text-[var(--text-05)]">New Scheduled Briefing</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Schedule Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Daily Policy & Support Digest"
                  className="cube-input text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Prompt Instruction
                </label>
                <textarea
                  rows={3}
                  required
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Summarize newly updated documents, key changes, and open action items."
                  className="cube-input text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-[var(--text-04)]">
                    <Bot className="h-3.5 w-3.5" />
                    <span>Assistant Agent</span>
                  </label>
                  <select
                    value={agentId}
                    onChange={(e) => setAgentId(e.target.value)}
                    className="cube-input text-xs"
                  >
                    <option value="">Default Assistant</option>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                    Frequency
                  </label>
                  <select
                    value={intervalMinutes}
                    onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                    className="cube-input text-xs"
                  >
                    {CADENCE_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {kbs.length > 0 && (
                <div>
                  <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-04)]">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Scope Knowledge Bases</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {kbs.map((kb) => {
                      const active = selectedKbIds.includes(kb.id);
                      return (
                        <button
                          key={kb.id}
                          type="button"
                          onClick={() => toggleKb(kb.id)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                            active
                              ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                              : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)]'
                          }`}
                        >
                          {kb.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-04)]">
                <input
                  type="checkbox"
                  checked={deepResearch}
                  onChange={(e) => setDeepResearch(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--theme-primary-05)]"
                />
                <span>Use multi-subagent Deep Research mode</span>
              </label>

              <div className="flex justify-end gap-2 border-t border-[var(--border-01)] pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="cube-btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="cube-btn-primary text-xs"
                >
                  {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Create Schedule</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
