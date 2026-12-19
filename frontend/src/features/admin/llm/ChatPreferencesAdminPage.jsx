import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, MessageSquare, ShieldCheck } from 'lucide-react';
import {
  useAdminWorkspaceSettingsQuery,
  useUpdateAdminWorkspaceSettingsMutation,
} from '@/hooks/useLlmQueries';

function PrefToggle({ title, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <div>
        <p className="text-xs font-semibold text-[var(--text-05)]">{title}</p>
        <p className="text-[11px] text-[var(--text-03)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? 'bg-[var(--theme-primary-05)]' : 'bg-zinc-600 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function ChatPreferencesAdminPage() {
  const settingsQuery = useAdminWorkspaceSettingsQuery();
  const updateMutation = useUpdateAdminWorkspaceSettingsMutation();
  const prefs = settingsQuery.data?.data?.chat_preferences;

  const [formState, setFormState] = useState({
    default_stream_enabled: true,
    default_allow_general_fallback: true,
    show_citations_expanded: false,
    show_run_steps: true,
    default_system_prompt: '',
    user_file_max_upload_size_mb: 25,
    file_token_count_threshold_k: 64,
    retention_days: 0,
  });
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!prefs) return;
    setFormState({
      default_stream_enabled: Boolean(prefs.default_stream_enabled),
      default_allow_general_fallback: Boolean(prefs.default_allow_general_fallback),
      show_citations_expanded: Boolean(prefs.show_citations_expanded),
      show_run_steps: Boolean(prefs.show_run_steps),
      default_system_prompt: prefs.default_system_prompt || '',
      user_file_max_upload_size_mb: prefs.user_file_max_upload_size_mb ?? 25,
      file_token_count_threshold_k: prefs.file_token_count_threshold_k ?? 64,
      retention_days: prefs.retention_days ?? 0,
    });
  }, [prefs]);

  const handleSave = async (event) => {
    event.preventDefault();
    setSavedNotice(false);
    await updateMutation.mutateAsync({
      chat_preferences: {
        ...formState,
        user_file_max_upload_size_mb: Number(formState.user_file_max_upload_size_mb) || 25,
        file_token_count_threshold_k: Number(formState.file_token_count_threshold_k) || 64,
        retention_days: Number(formState.retention_days) || 0,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Workspace Chat Preferences
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Control default grounding behavior, upload size limits, system guardrails, and
              conversation retention.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="cube-btn-primary text-xs"
          >
            {updateMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Save Preferences</span>
          </button>
        </div>
      </div>

      {/* Behavior Toggles */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] divide-y divide-[var(--border-01)]">
        <PrefToggle
          title="Default Token Streaming"
          description="Stream assistant tokens progressively in new user sessions."
          checked={formState.default_stream_enabled}
          onChange={(v) => setFormState((s) => ({ ...s, default_stream_enabled: v }))}
        />
        <PrefToggle
          title="Allow General AI Fallback by Default"
          description="When no indexed chunks match a query, allow general LLM reasoning instead of strict refusal."
          checked={formState.default_allow_general_fallback}
          onChange={(v) => setFormState((s) => ({ ...s, default_allow_general_fallback: v }))}
        />
        <PrefToggle
          title="Show Step Accordion (RunCard)"
          description="Display retrieval and tool execution progress steps above assistant answers."
          checked={formState.show_run_steps}
          onChange={(v) => setFormState((s) => ({ ...s, show_run_steps: v }))}
        />
        <PrefToggle
          title="Auto-Expand Inline Citations"
          description="Automatically expand source snippets beneath grounded answers."
          checked={formState.show_citations_expanded}
          onChange={(v) => setFormState((s) => ({ ...s, show_citations_expanded: v }))}
        />
      </section>

      {/* File Limits & Retention Policy */}
      <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--theme-primary-05)]" />
          <h2 className="text-sm font-semibold text-[var(--text-05)]">
            Upload Limits &amp; Retention
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Max Upload Size (MB)
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={formState.user_file_max_upload_size_mb}
              onChange={(e) =>
                setFormState((s) => ({ ...s, user_file_max_upload_size_mb: e.target.value }))
              }
              className="cube-input text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              File Token Threshold (K)
            </label>
            <input
              type="number"
              min={4}
              max={512}
              value={formState.file_token_count_threshold_k}
              onChange={(e) =>
                setFormState((s) => ({ ...s, file_token_count_threshold_k: e.target.value }))
              }
              className="cube-input text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Chat Retention Days (0 = Unlimited)
            </label>
            <input
              type="number"
              min={0}
              max={3650}
              value={formState.retention_days}
              onChange={(e) => setFormState((s) => ({ ...s, retention_days: e.target.value }))}
              className="cube-input text-xs"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
            Workspace Default System Guardrail (Optional)
          </label>
          <textarea
            rows={4}
            value={formState.default_system_prompt}
            onChange={(e) =>
              setFormState((s) => ({ ...s, default_system_prompt: e.target.value }))
            }
            placeholder="Example: Always prioritize verified company policy documents and avoid speculation."
            className="cube-input resize-y text-xs leading-relaxed"
          />
        </div>
      </section>
    </form>
  );
}
