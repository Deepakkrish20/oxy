import { useEffect, useState } from 'react';
import { Brain, CheckCircle2, Loader2, Save, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  useUpdateUserPreferencesMutation,
  useUserPreferencesQuery,
} from '@/hooks/useAuthQueries';
import { useLlmModelsQuery } from '@/hooks/useLlmQueries';

const REASONING_LEVELS = [
  { id: 'low', label: 'Fast (Low)', description: 'Minimal deliberation, quickest first token' },
  { id: 'medium', label: 'Balanced (Medium)', description: 'Standard synthesis & source verification' },
  { id: 'high', label: 'Deep (High)', description: 'Thorough multi-step reasoning for complex queries' },
];

export function PersonalChatPreferencesPage() {
  const prefsQuery = useUserPreferencesQuery();
  const modelsQuery = useLlmModelsQuery();
  const updateMutation = useUpdateUserPreferencesMutation();

  const models = modelsQuery.data?.data?.models || [];

  const [selectedModelKey, setSelectedModelKey] = useState('');
  const [temperature, setTemperature] = useState(0.2);
  const [reasoningEffort, setReasoningEffort] = useState('medium');
  const [memoriesEnabled, setMemoriesEnabled] = useState(true);
  const [customInstructions, setCustomInstructions] = useState('');
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const prefs = prefsQuery.data?.data;
    if (!prefs) return;
    if (prefs.default_provider && prefs.default_model) {
      setSelectedModelKey(`${prefs.default_provider}::${prefs.default_model}`);
    } else {
      setSelectedModelKey('');
    }
    setTemperature(
      typeof prefs.default_temperature === 'number' ? prefs.default_temperature : 0.2
    );
    setReasoningEffort(prefs.default_reasoning_effort || 'medium');
    setMemoriesEnabled(prefs.memories_enabled ?? true);
    setCustomInstructions(prefs.custom_instructions || '');
  }, [prefsQuery.data]);

  const handleSave = async (e) => {
    e.preventDefault();
    setNotice('');
    setErrorMessage('');

    let defaultProvider = null;
    let defaultModel = null;
    if (selectedModelKey && selectedModelKey.includes('::')) {
      const [prov, mod] = selectedModelKey.split('::');
      defaultProvider = prov || null;
      defaultModel = mod || null;
    }

    try {
      await updateMutation.mutateAsync({
        default_provider: defaultProvider,
        default_model: defaultModel,
        default_temperature: Number(temperature),
        default_reasoning_effort: reasoningEffort,
        memories_enabled: memoriesEnabled,
        custom_instructions: customInstructions.trim(),
      });
      setNotice('Personal chat preferences updated.');
    } catch (err) {
      setErrorMessage(err?.response?.data?.detail || 'Could not save chat preferences.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <SlidersHorizontal className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
            Personal Chat Preferences
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Configure your personal default language model, temperature, reasoning depth, and system instructions.
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[var(--text-05)]">Preferred Default Model</span>
              <select
                value={selectedModelKey}
                onChange={(e) => setSelectedModelKey(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-3 py-2 text-xs text-[var(--text-05)] focus:border-[var(--theme-primary-05)] focus:outline-none"
              >
                <option value="">Use Workspace Admin Default</option>
                {models.map((m) => (
                  <option key={`${m.provider}::${m.model}`} value={`${m.provider}::${m.model}`}>
                    {m.label || `${m.provider} · ${m.model}`}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--text-05)]">Sampling Temperature</span>
                <span className="rounded-md border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-05)]">
                  {Number(temperature).toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="w-full accent-[var(--theme-primary-05)]"
              />
              <div className="flex justify-between text-[10px] text-[var(--text-03)]">
                <span>0.0 (Deterministic)</span>
                <span>1.0 (Balanced)</span>
                <span>2.0 (Creative)</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--text-05)]">Default Reasoning Effort</div>
            <div className="grid gap-3 sm:grid-cols-3">
              {REASONING_LEVELS.map((lvl) => {
                const active = reasoningEffort === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setReasoningEffort(lvl.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/10'
                        : 'border-[var(--border-01)] bg-[var(--background-neutral-01)] hover:border-[var(--text-02)]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[var(--text-05)]">{lvl.label}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-03)]">{lvl.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Brain className="h-4 w-4 text-[var(--theme-primary-05)]" />
              <div>
                <div className="text-xs font-semibold text-[var(--text-05)]">Workspace Memories</div>
                <div className="text-[11px] text-[var(--text-03)]">
                  Allow CUBE to remember personal context preferences across sessions.
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={memoriesEnabled}
              onClick={() => setMemoriesEnabled((prev) => !prev)}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                memoriesEnabled ? 'bg-[var(--theme-primary-05)]' : 'bg-[var(--background-neutral-02)]'
              }`}
            >
              <span
                className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                  memoriesEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-[var(--text-05)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              <span>Personal Custom Instructions</span>
            </span>
            <p className="text-[11px] text-[var(--text-03)]">
              Appended to your system prompt on new sessions (e.g. response formatting, role context, or citation style).
            </p>
            <textarea
              rows={5}
              maxLength={4000}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="Respond concisely with bullet points, cite exact document names, and format SQL in PostgreSQL syntax."
              className="w-full rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-3 py-2.5 text-xs text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:border-[var(--theme-primary-05)] focus:outline-none"
            />
            <div className="text-right text-[10px] text-[var(--text-03)]">
              {customInstructions.length} / 4000 characters
            </div>
          </label>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={updateMutation.isPending || prefsQuery.isLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary-05)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {updateMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Chat Preferences</span>
          </button>
        </div>
      </form>
    </div>
  );
}
