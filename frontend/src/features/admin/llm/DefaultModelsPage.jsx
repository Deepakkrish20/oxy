import { useMemo, useState } from 'react';
import { CheckCircle2, Cpu, Eye, Loader2, MessageSquare, Search, ShieldCheck, Sparkles } from 'lucide-react';
import {
  useAdminWorkspaceSettingsQuery,
  useLlmModelsQuery,
  useUpdateAdminWorkspaceSettingsMutation,
} from '@/hooks/useLlmQueries';

const MODEL_ROLES = [
  {
    key: 'chat_naming_model',
    title: 'Chat Session Naming',
    description: 'Generates concise titles for new chat conversations after the first turn.',
    icon: MessageSquare,
  },
  {
    key: 'search_decision_model',
    title: 'Search & Retrieval Decision',
    description: 'Fast model that decides query reformulation and retrieval routing.',
    icon: Search,
  },
  {
    key: 'contextual_rag_model',
    title: 'Contextual RAG Summaries',
    description: 'Summarizes surrounding document context during background chunk ingestion.',
    icon: Sparkles,
  },
  {
    key: 'vision_model',
    title: 'Vision & Image Inspection',
    description: 'Processes diagrams, screenshots, and scanned pages attached by users.',
    icon: Eye,
  },
  {
    key: 'memory_model',
    title: 'Workspace Memory Extraction',
    description: 'Distills long-term user preferences and project memory cleanly.',
    icon: Cpu,
  },
  {
    key: 'auto_approval_model',
    title: 'Tool Auto-Approval Guardrail',
    description: 'Lightweight safety model evaluating automated agent tool invocations.',
    icon: ShieldCheck,
  },
];

export function DefaultModelsPage() {
  const settingsQuery = useAdminWorkspaceSettingsQuery();
  const catalogQuery = useLlmModelsQuery();
  const updateMutation = useUpdateAdminWorkspaceSettingsMutation();
  const [savedRole, setSavedRole] = useState('');

  const models = useMemo(() => catalogQuery.data?.data?.models || [], [catalogQuery.data]);
  const modelSettings = settingsQuery.data?.data?.models || {};

  const handleRoleChange = async (roleKey, value) => {
    await updateMutation.mutateAsync({
      models: {
        ...modelSettings,
        [roleKey]: value || null,
      },
    });
    setSavedRole(roleKey);
    setTimeout(() => setSavedRole(''), 2000);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Default &amp; Decision Models
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Assign specialized fast, vision, naming, and guardrail models across CUBE tasks.
            </p>
          </div>
        </div>

        {updateMutation.isPending && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-03)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Saving...
          </span>
        )}
      </div>

      <section className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] divide-y divide-[var(--border-01)]">
        {MODEL_ROLES.map((role) => {
          const Icon = role.icon;
          const currentVal = modelSettings[role.key] || '';
          const justSaved = savedRole === role.key;

          return (
            <div
              key={role.key}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--theme-primary-05)]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-[var(--text-05)]">{role.title}</p>
                    {justSaved && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Saved
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-03)]">{role.description}</p>
                </div>
              </div>

              <select
                value={currentVal}
                disabled={settingsQuery.isLoading || updateMutation.isPending}
                onChange={(e) => handleRoleChange(role.key, e.target.value)}
                aria-label={role.title}
                className="cube-input w-full py-1.5 text-xs font-medium sm:w-64"
              >
                <option value="">Use Workspace Default Model</option>
                {models.map((opt) => {
                  const val = `${opt.provider}::${opt.model_name}`;
                  return (
                    <option key={val} value={val}>
                      {opt.model_name} ({opt.provider_label})
                    </option>
                  );
                })}
              </select>
            </div>
          );
        })}
      </section>
    </div>
  );
}
