import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';

export function AgentForm({
  initialAgent = null,
  knowledgeBases,
  isSubmitting,
  onSubmit,
  onCancel,
}) {
  const [name, setName] = useState(initialAgent?.name || '');
  const [description, setDescription] = useState(initialAgent?.description || '');
  const [systemPrompt, setSystemPrompt] = useState(initialAgent?.system_prompt || '');
  const [selectedKbIds, setSelectedKbIds] = useState(initialAgent?.knowledge_base_ids || []);
  const [allowGeneralFallback, setAllowGeneralFallback] = useState(
    Boolean(initialAgent?.allow_general_fallback)
  );

  useEffect(() => {
    setName(initialAgent?.name || '');
    setDescription(initialAgent?.description || '');
    setSystemPrompt(initialAgent?.system_prompt || '');
    setSelectedKbIds(initialAgent?.knowledge_base_ids || []);
    setAllowGeneralFallback(Boolean(initialAgent?.allow_general_fallback));
  }, [initialAgent]);

  const toggleKb = (kbId) => {
    setSelectedKbIds((prev) =>
      prev.includes(kbId) ? prev.filter((id) => id !== kbId) : [...prev, kbId]
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name.trim() || !systemPrompt.trim()) return;
    onSubmit({
      name: name.trim(),
      description: description.trim() || null,
      system_prompt: systemPrompt.trim(),
      knowledge_base_ids: selectedKbIds,
      allow_general_fallback: allowGeneralFallback,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="theme-transition mt-5 rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 dark:border-sky-400/25 dark:bg-[#0b193b]/90"
    >
      <div className="mb-3 flex items-center justify-between">
        <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
          {initialAgent ? `Edit "${initialAgent.name}"` : 'Create Specialized AI Agent'}
        </h5>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close form"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          required
          maxLength={255}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Agent name (e.g. HR Policy Specialist)"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />
        <input
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Short description of expertise"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />
      </div>

      <div className="mt-3">
        <textarea
          rows={3}
          required
          value={systemPrompt}
          onChange={(event) => setSystemPrompt(event.target.value)}
          placeholder="System prompt defining role, tone, and response instructions..."
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          Assigned Knowledge Bases (leave empty for all accessible)
        </span>
        <div className="flex flex-wrap gap-1.5">
          {knowledgeBases.map((kb) => {
            const active = selectedKbIds.includes(kb.id);
            return (
              <button
                key={kb.id}
                type="button"
                onClick={() => toggleKb(kb.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-500/30 dark:text-sky-100'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-sky-400/20 dark:bg-[#0d1d42] dark:text-slate-300'
                }`}
              >
                {active && <CheckCircle2 className="h-3 w-3" />}
                <span>{kb.name}</span>
              </button>
            );
          })}
          {knowledgeBases.length === 0 && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              No knowledge bases created yet.
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={allowGeneralFallback}
            onChange={(event) => setAllowGeneralFallback(event.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Allow general AI fallback when no matching chunks exist</span>
        </label>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-sky-400/20 dark:bg-[#0d1d42] dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !name.trim() || !systemPrompt.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{initialAgent ? 'Save Changes' : 'Create Agent'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
