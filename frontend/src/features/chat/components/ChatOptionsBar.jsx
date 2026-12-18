import { BookOpen, Bot, CheckCircle2, Globe2, Radio } from 'lucide-react';

export function ChatOptionsBar({
  agents = [],
  selectedAgentId = '',
  onSelectAgent,
  knowledgeBases,
  selectedKbIds,
  onToggleKb,
  onClearKbs,
  streamEnabled,
  onToggleStream,
  allowGeneralFallback,
  onToggleFallback,
}) {
  return (
    <div className="theme-transition flex flex-col gap-2.5 border-b border-slate-200/80 bg-slate-50/70 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-sky-400/15 dark:bg-[#071128]/70">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Agent Selector */}
        {agents.length > 0 && (
          <div className="flex items-center gap-1.5">
            <Bot className="h-3.5 w-3.5 text-indigo-500 dark:text-sky-400" />
            <select
              value={selectedAgentId}
              onChange={(event) => onSelectAgent?.(event.target.value)}
              aria-label="Select AI Agent"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-sky-400/20 dark:bg-[#0d1d42] dark:text-slate-200"
            >
              <option value="">Default Assistant</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Knowledge Base Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <BookOpen className="h-3.5 w-3.5 text-blue-500 dark:text-sky-400" />
            Knowledge Bases:
          </span>

          <button
            type="button"
            onClick={onClearKbs}
            className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
              selectedKbIds.length === 0
                ? 'border-blue-500 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-500/30 dark:text-sky-100'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-sky-400/20 dark:bg-[#0d1d42] dark:text-slate-300'
            }`}
          >
            {selectedAgentId ? 'Agent default' : 'All accessible'}
          </button>

          {knowledgeBases.map((kb) => {
            const active = selectedKbIds.includes(kb.id);
            return (
              <button
                key={kb.id}
                type="button"
                onClick={() => onToggleKb(kb.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-sky-400/60 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-sky-400/20 dark:bg-[#0d1d42] dark:text-slate-300'
                }`}
              >
                {active && <CheckCircle2 className="h-3 w-3" />}
                <span>{kb.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Toggles */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={streamEnabled}
            onChange={(event) => onToggleStream(event.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <Radio className="h-3.5 w-3.5 text-emerald-500" />
          <span>Stream</span>
        </label>

        <label
          title="Allow the LLM to answer using general knowledge if no relevant documents are found"
          className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
        >
          <input
            type="checkbox"
            checked={allowGeneralFallback}
            onChange={(event) => onToggleFallback(event.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <Globe2 className="h-3.5 w-3.5 text-indigo-500 dark:text-sky-400" />
          <span>General AI Fallback</span>
        </label>
      </div>
    </div>
  );
}
