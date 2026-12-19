import {
  BookOpen,
  Bot,
  CheckCircle2,
  FolderOpen,
  Globe2,
  Loader2,
  MessageSquare,
  Minimize2,
  PanelLeft,
  PanelRightOpen,
  Radio,
  Search,
  X,
} from 'lucide-react';

export function ChatOptionsBar({
  showHistory = false,
  onToggleHistory,
  activeProject = null,
  onClearProject,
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
  canCompact = false,
  isCompacting = false,
  onCompact,
  rightPanelOpen = false,
  sourcesCount = 0,
  onToggleRightPanel,
  onSwitchToSearch,
}) {
  return (
    <div className="theme-transition flex flex-col gap-2.5 border-b border-[var(--border-01)] bg-[var(--background-tint-01)]/95 px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {onSwitchToSearch && (
          <div
            role="tablist"
            aria-label="Workspace mode"
            className="inline-flex rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={true}
              className="inline-flex items-center gap-1 rounded-md bg-[var(--theme-primary-05)] px-2.5 py-0.5 text-[11px] font-semibold text-white"
            >
              <MessageSquare className="h-3 w-3" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={onSwitchToSearch}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-03)] hover:text-[var(--text-05)]"
            >
              <Search className="h-3 w-3" />
              <span>Search</span>
            </button>
          </div>
        )}

        {onToggleHistory && (
          <button
            type="button"
            onClick={onToggleHistory}
            title={showHistory ? 'Hide split history' : 'Show split history'}
            aria-label={showHistory ? 'Hide split history' : 'Show split history'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              showHistory
                ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]'
            }`}
          >
            <PanelLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Split History</span>
          </button>
        )}

        {activeProject && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] px-2.5 py-1 text-[11px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
            <FolderOpen className="h-3.5 w-3.5" />
            <span>{activeProject.name}</span>
            {onClearProject && (
              <button
                type="button"
                onClick={onClearProject}
                aria-label="Clear active project"
                className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        )}

        {agents.length > 0 && (
          <div className="flex items-center gap-1.5">
            <Bot className="h-3.5 w-3.5 text-[var(--text-03)]" />
            <select
              value={selectedAgentId}
              onChange={(event) => onSelectAgent?.(event.target.value)}
              aria-label="Select AI Agent"
              className="rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-04)] focus:border-[var(--theme-primary-05)] focus:outline-none"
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
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-03)]">
            <BookOpen className="h-3.5 w-3.5" />
            Sources:
          </span>

          <button
            type="button"
            onClick={onClearKbs}
            className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
              selectedKbIds.length === 0
                ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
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
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                    : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                {active && <CheckCircle2 className="h-3 w-3" />}
                <span>{kb.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Toggles + Context Compaction */}
      <div className="flex flex-wrap items-center gap-3">
        {canCompact && onCompact && (
          <button
            type="button"
            disabled={isCompacting}
            onClick={onCompact}
            title="Summarize older turns into a compact context checkpoint"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)] disabled:opacity-50"
          >
            {isCompacting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Minimize2 className="h-3 w-3" />
            )}
            <span>Compact</span>
          </button>
        )}

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)] hover:text-[var(--text-05)]">
          <input
            type="checkbox"
            checked={streamEnabled}
            onChange={(event) => onToggleStream(event.target.checked)}
            className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
          />
          <Radio className="h-3.5 w-3.5 text-emerald-500" />
          <span>Stream</span>
        </label>

        <label
          title="Allow the LLM to answer using general knowledge if no relevant documents are found"
          className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[var(--text-03)] hover:text-[var(--text-05)]"
        >
          <input
            type="checkbox"
            checked={allowGeneralFallback}
            onChange={(event) => onToggleFallback(event.target.checked)}
            className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
          />
          <Globe2 className="h-3.5 w-3.5 text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]" />
          <span>General AI Fallback</span>
        </label>

        {onToggleRightPanel && (
          <button
            type="button"
            onClick={onToggleRightPanel}
            title={rightPanelOpen ? 'Hide inspector panel' : 'Open Sources & Files panel'}
            aria-label={rightPanelOpen ? 'Hide inspector panel' : 'Open Sources & Files panel'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              rightPanelOpen
                ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)] text-white'
                : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]'
            }`}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
            <span>Sources{sourcesCount > 0 ? ` (${sourcesCount})` : ''}</span>
          </button>
        )}
      </div>
    </div>
  );
}
