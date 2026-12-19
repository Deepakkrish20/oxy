import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bot,
  CheckCircle2,
  Globe,
  Lock,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import {
  useAgentsQuery,
  useDeleteAgentMutation,
  useUpdateAgentMutation,
  useUpdateAgentPrioritiesMutation,
} from '@/hooks/useAgentQueries';

export function AdminAgentsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [banner, setBanner] = useState(null);

  const agentsQuery = useAgentsQuery({ includeInactive: true });
  const updateAgentMutation = useUpdateAgentMutation();
  const updatePrioritiesMutation = useUpdateAgentPrioritiesMutation();
  const deleteAgentMutation = useDeleteAgentMutation();

  const agents = useMemo(() => agentsQuery.data?.data?.items || [], [agentsQuery.data]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q)
    );
  }, [agents, searchTerm]);

  const movePriority = async (index, delta) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= filtered.length) return;
    const reordered = [...filtered];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const priorities = {};
    reordered.forEach((ag, pos) => {
      priorities[ag.id] = pos + 1;
    });
    try {
      await updatePrioritiesMutation.mutateAsync(priorities);
      setBanner({ type: 'success', text: 'Updated agent display order.' });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to reorder agents.' });
    }
  };

  const toggleFlag = async (agent, field, label) => {
    try {
      await updateAgentMutation.mutateAsync({
        id: agent.id,
        payload: { [field]: !agent[field] },
      });
      setBanner({ type: 'success', text: `Updated ${label} for "${agent.name}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update agent.' });
    }
  };

  const handleDelete = async (agent) => {
    if (confirmDeleteId !== agent.id) {
      setConfirmDeleteId(agent.id);
      return;
    }
    try {
      await deleteAgentMutation.mutateAsync(agent.id);
      setConfirmDeleteId(null);
      setBanner({ type: 'success', text: `Deleted agent "${agent.name}".` });
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Failed to delete agent.' });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Manage Agents
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Control workspace-wide agent visibility, featured pinning, priority order, and activation.
            </p>
          </div>
        </div>

        <Link to={ROUTES.AGENTS} className="cube-btn-primary text-xs">
          <Plus className="h-3.5 w-3.5" />
          <span>Open Agent Studio</span>
        </Link>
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

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search agents..."
          aria-label="Filter agents"
          className="cube-input py-2 !pl-9 text-xs"
        />
      </div>

      {agentsQuery.isLoading ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          Loading workspace agents...
        </div>
      ) : filtered.length === 0 ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          No agents found. Create specialized assistants in Agent Studio.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] shadow-[var(--shadow-box-01)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-01)] text-[11px] tracking-wider text-[var(--text-02)] uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Agent</th>
                <th className="px-4 py-3 font-semibold">Visibility</th>
                <th className="px-4 py-3 font-semibold">Capabilities</th>
                <th className="px-4 py-3 font-semibold">Featured</th>
                <th className="px-4 py-3 font-semibold">Active</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-01)]">
              {filtered.map((ag, idx) => (
                <tr key={ag.id} className="hover:bg-[var(--background-tint-01)]/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || updatePrioritiesMutation.isPending}
                        onClick={() => movePriority(idx, -1)}
                        aria-label="Move up"
                        className="rounded p-1 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={
                          idx === filtered.length - 1 || updatePrioritiesMutation.isPending
                        }
                        onClick={() => movePriority(idx, 1)}
                        aria-label="Move down"
                        className="rounded p-1 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <Link
                      to={`${ROUTES.CHAT}?agentId=${ag.id}`}
                      className="text-sm font-bold text-[var(--text-05)] hover:text-[var(--theme-primary-04)] hover:underline"
                    >
                      {ag.name}
                    </Link>
                    {ag.description && (
                      <p className="mt-0.5 line-clamp-1 max-w-xs text-[11px] text-[var(--text-03)]">
                        {ag.description}
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleFlag(ag, 'is_public', 'visibility')}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        ag.is_public
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {ag.is_public ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      <span>{ag.is_public ? 'Public' : 'Private'}</span>
                    </button>
                  </td>

                  <td className="px-4 py-3 text-[11px] text-[var(--text-03)]">
                    {(ag.knowledge_base_ids?.length || 0) + (ag.document_set_ids?.length || 0)}{' '}
                    sources · {ag.skill_ids?.length || 0} skills ·{' '}
                    {(ag.enabled_tools?.length || 0) + (ag.integration_ids?.length || 0)} tools
                  </td>

                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleFlag(ag, 'is_featured', 'featured status')}
                      aria-label={`Toggle featured for ${ag.name}`}
                      className="rounded-lg p-1.5 hover:bg-[var(--background-tint-02)]"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          ag.is_featured
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[var(--text-02)]'
                        }`}
                      />
                    </button>
                  </td>

                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={Boolean(ag.is_active)}
                      onChange={() => toggleFlag(ag, 'is_active', 'active state')}
                      aria-label={`Toggle active for ${ag.name}`}
                      className="h-4 w-4 accent-[var(--theme-primary-05)]"
                    />
                  </td>

                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(ag)}
                      onBlur={() => {
                        if (confirmDeleteId === ag.id) setConfirmDeleteId(null);
                      }}
                      className={`rounded-xl border px-2.5 py-1 text-xs font-medium ${
                        confirmDeleteId === ag.id
                          ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                          : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-rose-400'
                      }`}
                    >
                      {confirmDeleteId === ag.id ? 'Confirm?' : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
