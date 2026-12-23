import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  FolderOpen,
  Globe2,
  Loader2,
  Minimize2,
  MoreHorizontal,
  PanelLeft,
  PanelRightOpen,
  Radio,
  Search,
  Share,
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
  knowledgeBases = [],
  selectedKbIds = [],
  onToggleKb,
  onClearKbs,
  streamEnabled = true,
  onToggleStream,
  allowGeneralFallback = true,
  onToggleFallback,
  canCompact = false,
  isCompacting = false,
  onCompact,
  rightPanelOpen = false,
  sourcesCount = 0,
  onToggleRightPanel,
  onSwitchToSearch,
}) {
  const [sharedCopied, setSharedCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const handleShareThread = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setSharedCopied(true);
      setTimeout(() => setSharedCopied(false), 1800);
    } catch {
      // Ignore clipboard failure.
    }
  };

  return (
    <div className="theme-transition flex h-11 shrink-0 items-center justify-between gap-2 bg-[var(--background-neutral-00)]/95 px-4 backdrop-blur-sm sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        {activeProject && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--theme-primary-05)]/40 bg-[var(--theme-primary-01)] px-2.5 py-1 text-[11px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="truncate">{activeProject.name}</span>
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
      </div>

      <div className="flex items-center gap-1.5">
        {onToggleRightPanel && (
          <button
            type="button"
            onClick={onToggleRightPanel}
            title={rightPanelOpen ? 'Hide Cited Sources panel' : 'Show Cited Sources panel'}
            aria-label={rightPanelOpen ? 'Hide Cited Sources panel' : 'Show Cited Sources panel'}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
              rightPanelOpen
                ? 'bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
            }`}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              Sources{sourcesCount > 0 ? ` (${sourcesCount})` : ''}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={handleShareThread}
          title="Copy link to share conversation"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-03)] transition-colors hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
        >
          {sharedCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              <span className="text-emerald-500">Copied</span>
            </>
          ) : (
            <>
              <Share className="h-3.5 w-3.5" />
              <span>Share</span>
            </>
          )}
        </button>

        {/* Overflow Menu preserving all Workspace / Agent / KB / Stream / Fallback controls */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Conversation options"
            aria-expanded={menuOpen}
            title="Conversation & search options"
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
              menuOpen
                ? 'bg-[var(--background-tint-02)] text-[var(--text-05)]'
                : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
            }`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Conversation options"
              className="cube-surface-elevated animate-fade-slide-up absolute top-full right-0 z-50 mt-1.5 w-72 space-y-3 rounded-2xl p-3 text-xs"
            >
              {agents.length > 0 && (
                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-03)]">
                    <Bot className="h-3.5 w-3.5" />
                    <span>Assistant</span>
                  </label>
                  <select
                    value={selectedAgentId}
                    onChange={(event) => onSelectAgent?.(event.target.value)}
                    aria-label="Select AI Agent"
                    className="cube-input py-1.5 text-xs"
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

              {knowledgeBases.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-03)]">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Knowledge Sources</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={onClearKbs}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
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
                          onClick={() => onToggleKb?.(kb.id)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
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
              )}

              <div className="space-y-1.5 border-t border-[var(--border-01)] pt-2">
                <label className="flex cursor-pointer items-center justify-between rounded-lg px-1.5 py-1 text-[11px] font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-01)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Stream Responses</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={streamEnabled}
                    onChange={(event) => onToggleStream?.(event.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
                  />
                </label>

                <label
                  title="Allow general AI reasoning when no matching documents are retrieved"
                  className="flex cursor-pointer items-center justify-between rounded-lg px-1.5 py-1 text-[11px] font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-01)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Globe2 className="h-3.5 w-3.5 text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]" />
                    <span>General AI Fallback</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={allowGeneralFallback}
                    onChange={(event) => onToggleFallback?.(event.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
                  />
                </label>
              </div>

              <div className="space-y-1 border-t border-[var(--border-01)] pt-2">
                {onToggleHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleHistory();
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-01)] hover:text-[var(--text-05)]"
                  >
                    <PanelLeft className="h-3.5 w-3.5" />
                    <span>{showHistory ? 'Hide Split History' : 'Show Split History'}</span>
                  </button>
                )}

                {canCompact && onCompact && (
                  <button
                    type="button"
                    disabled={isCompacting}
                    onClick={() => {
                      onCompact();
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-01)] hover:text-[var(--text-05)] disabled:opacity-50"
                  >
                    {isCompacting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Minimize2 className="h-3.5 w-3.5" />
                    )}
                    <span>Compact Context</span>
                  </button>
                )}

                {onSwitchToSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSwitchToSearch();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-01)] hover:text-[var(--text-05)]"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>Switch to Search Docs</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
