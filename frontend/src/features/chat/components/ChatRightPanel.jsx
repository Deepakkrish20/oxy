import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  PanelRightClose,
  Play,
  Search,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { useDocumentChunksQuery } from '@/hooks/useDocumentQueries';
import { documentsService } from '@/services/documentsService';
import { researchService } from '@/services/researchService';
import {
  extractMarkdownArtifacts,
  formatRelativeTime,
  formatSourceOrigin,
  formatSourceTitle,
  getSourceMeta,
} from '@/features/chat/components/sourceFormatters';
import { SourceTypeIcon } from '@/features/chat/components/sourceUtils';

const DEFAULT_PANEL_WIDTH = 410;
const MIN_PANEL_WIDTH = 310;
const MAX_PANEL_WIDTH = 680;
const WIDTH_STORAGE_KEY = 'cube-chat-right-panel-width';

function readStoredWidth() {
  if (typeof window === 'undefined') return DEFAULT_PANEL_WIDTH;
  try {
    const raw = Number(window.localStorage.getItem(WIDTH_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= MIN_PANEL_WIDTH && raw <= MAX_PANEL_WIDTH) {
      return raw;
    }
  } catch {
    // Ignore storage read errors.
  }
  return DEFAULT_PANEL_WIDTH;
}

export function ChatRightPanel({
  open = false,
  activeTab = 'sources',
  onTabChange,
  onClose,
  messages = [],
  focusedMessage = null,
  selectedCitation = null,
  onSelectCitation,
}) {
  const [panelWidth, setPanelWidth] = useState(readStoredWidth);
  const [sourceQuery, setSourceQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [downloadingId, setDownloadingId] = useState(null);
  const [copiedArtifactId, setCopiedArtifactId] = useState(null);
  const [artifactViewModes, setArtifactViewModes] = useState({});
  const [sandboxRuns, setSandboxRuns] = useState({});
  const [runningArtifactId, setRunningArtifactId] = useState(null);
  const dragRef = useRef(null);

  const chunksQuery = useDocumentChunksQuery(
    activeTab === 'preview' ? selectedCitation?.document_id : null
  );

  // Deduplicated sources for the focused message, plus all thread sources
  const { focusedCitations, allCitations, availableTypes } = useMemo(() => {
    const seenFocused = new Set();
    const focused = [];
    const targetList = Array.isArray(focusedMessage?.citations) ? focusedMessage.citations : [];
    targetList.forEach((cit, idx) => {
      const key = `${cit.document_id}:${cit.chunk_index}`;
      if (!seenFocused.has(key)) {
        seenFocused.add(key);
        focused.push({ ...cit, citationNumber: idx + 1 });
      }
    });

    const seenAll = new Set();
    const all = [];
    messages.forEach((msg) => {
      if (msg.role !== 'assistant' || !Array.isArray(msg.citations)) return;
      msg.citations.forEach((cit, idx) => {
        const key = `${cit.document_id}:${cit.chunk_index}`;
        if (!seenAll.has(key)) {
          seenAll.add(key);
          all.push({ ...cit, citationNumber: idx + 1, messageId: msg.id });
        }
      });
    });

    const types = Array.from(new Set(all.map((c) => c.source_type || 'file')));
    return { focusedCitations: focused, allCitations: all, availableTypes: types };
  }, [focusedMessage, messages]);

  const artifacts = useMemo(() => extractMarkdownArtifacts(messages), [messages]);

  const matchesFilter = (cit) => {
    if (typeFilter !== 'all' && (cit.source_type || 'file') !== typeFilter) return false;
    if (!sourceQuery.trim()) return true;
    const q = sourceQuery.toLowerCase();
    return (
      formatSourceTitle(cit).toLowerCase().includes(q) ||
      (cit.snippet || '').toLowerCase().includes(q) ||
      formatSourceOrigin(cit).toLowerCase().includes(q)
    );
  };

  const visibleFocused = focusedCitations.filter(matchesFilter);
  const focusedKeys = new Set(focusedCitations.map((c) => `${c.document_id}:${c.chunk_index}`));
  const additionalCitations = allCitations
    .filter((c) => !focusedKeys.has(`${c.document_id}:${c.chunk_index}`))
    .filter(matchesFilter);

  useEffect(() => {
    try {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(panelWidth));
    } catch {
      // Ignore storage failures.
    }
  }, [panelWidth]);

  if (!open) return null;

  const handlePointerDown = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = panelWidth;
    dragRef.current = { startX, startWidth };

    const handleMove = (moveEvent) => {
      if (!dragRef.current) return;
      const delta = dragRef.current.startX - moveEvent.clientX;
      const maxAllowed = Math.min(MAX_PANEL_WIDTH, Math.floor(window.innerWidth * 0.58));
      const nextWidth = Math.max(MIN_PANEL_WIDTH, Math.min(maxAllowed, startWidth + delta));
      setPanelWidth(nextWidth);
    };

    const handleUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleDownloadSource = async (citation) => {
    if (!citation?.document_id) return;
    setDownloadingId(citation.document_id);
    try {
      const res = await documentsService.downloadDocumentBlob(citation.document_id);
      const blob = res instanceof Blob ? res : new Blob([res]);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = formatSourceTitle(citation);
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback gracefully if document isn't backed by MinIO (e.g. external URL).
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyArtifact = async (artifact) => {
    try {
      await navigator.clipboard.writeText(artifact.code);
      setCopiedArtifactId(artifact.id);
      setTimeout(() => setCopiedArtifactId(null), 1600);
    } catch {
      // Ignore clipboard failure.
    }
  };

  const handleDownloadArtifact = (artifact) => {
    const extMap = {
      python: 'py',
      py: 'py',
      html: 'html',
      htm: 'html',
      svg: 'svg',
      javascript: 'js',
      js: 'js',
      typescript: 'ts',
      ts: 'ts',
      json: 'json',
      markdown: 'md',
      md: 'md',
    };
    const ext = extMap[artifact.language] || 'txt';
    const blob = new Blob([artifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cube-artifact-${artifact.artifactIndex || 1}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRunPythonArtifact = async (artifact) => {
    setRunningArtifactId(artifact.id);
    try {
      const res = await researchService.executePythonCode({ code: artifact.code });
      setSandboxRuns((prev) => ({ ...prev, [artifact.id]: res?.data }));
    } catch (err) {
      setSandboxRuns((prev) => ({
        ...prev,
        [artifact.id]: {
          success: false,
          exit_code: -1,
          stdout: '',
          stderr: err?.message || 'Sandbox request failed.',
          duration_ms: 0,
        },
      }));
    } finally {
      setRunningArtifactId(null);
    }
  };

  const chunks = chunksQuery.data?.data?.items || [];

  return (
    <aside
      aria-label="Sources and document inspector"
      style={{ '--panel-w': `${panelWidth}px` }}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[92vw] shrink-0 border-l border-[var(--border-01)] bg-[var(--background-neutral-00)] shadow-2xl lg:static lg:z-auto lg:w-[var(--panel-w)] lg:max-w-none lg:shadow-none"
    >
      {/* Desktop Drag Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize side panel"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onDoubleClick={() => setPanelWidth(DEFAULT_PANEL_WIDTH)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setPanelWidth((w) => Math.min(MAX_PANEL_WIDTH, w + 24));
          if (e.key === 'ArrowRight') setPanelWidth((w) => Math.max(MIN_PANEL_WIDTH, w - 24));
        }}
        title="Drag to resize • Double-click to reset width"
        className="hidden w-1.5 cursor-col-resize items-center justify-center border-r border-transparent transition-colors hover:bg-[var(--theme-primary-05)]/35 lg:flex"
      >
        <div className="h-8 w-0.5 rounded-full bg-[var(--border-02)]" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Panel Tab Strip Header */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-01)] px-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => onTabChange?.('sources')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeTab === 'sources'
                  ? 'bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                  : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Cited Sources</span>
              <span className="rounded bg-[var(--background-tint-02)] px-1 text-[10px]">
                {focusedCitations.length || allCitations.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange?.('preview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeTab === 'preview'
                  ? 'bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                  : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>File Preview</span>
            </button>

            {artifacts.length > 0 && (
              <button
                type="button"
                onClick={() => onTabChange?.('artifacts')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'artifacts'
                    ? 'bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                    : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>Artifacts</span>
                <span className="rounded bg-[var(--background-tint-02)] px-1 text-[10px]">
                  {artifacts.length}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector panel"
            className="rounded-lg p-1.5 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
          >
            <PanelRightClose className="h-4 w-4 hidden lg:block" />
            <X className="h-4 w-4 lg:hidden" />
          </button>
        </div>

        {/* Tab 1: Sources Directory */}
        {activeTab === 'sources' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="space-y-2 border-b border-[var(--border-01)] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-02)]" />
                <input
                  type="text"
                  value={sourceQuery}
                  onChange={(e) => setSourceQuery(e.target.value)}
                  placeholder="Filter cited sources..."
                  className="cube-input py-1.5 pl-8 text-xs"
                />
              </div>

              {availableTypes.length > 1 && (
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setTypeFilter('all')}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      typeFilter === 'all'
                        ? 'bg-[var(--theme-primary-05)] text-white'
                        : 'bg-[var(--background-tint-02)] text-[var(--text-03)]'
                    }`}
                  >
                    All
                  </button>
                  {availableTypes.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTypeFilter(st)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        typeFilter === st
                          ? 'bg-[var(--theme-primary-05)] text-white'
                          : 'bg-[var(--background-tint-02)] text-[var(--text-03)]'
                      }`}
                    >
                      <SourceTypeIcon sourceType={st} className="h-2.5 w-2.5" />
                      <span>{getSourceMeta(st).label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-3">
              {visibleFocused.length === 0 && additionalCitations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-01)] py-10 text-center text-xs text-[var(--text-02)]">
                  No grounded sources match your current filter.
                </div>
              ) : (
                <>
                  {visibleFocused.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="px-1 text-[10px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
                        Selected Answer Citations ({visibleFocused.length})
                      </p>
                      {visibleFocused.map((cit, idx) => {
                        const isSelected =
                          selectedCitation?.document_id === cit.document_id &&
                          selectedCitation?.chunk_index === cit.chunk_index;
                        return (
                          <SourceRowCard
                            key={`${cit.document_id}-${cit.chunk_index}-${idx}`}
                            citation={cit}
                            selected={isSelected}
                            onClick={() => {
                              onSelectCitation?.(cit);
                              onTabChange?.('preview');
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                  {additionalCitations.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="px-1 text-[10px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
                        Earlier Thread Sources ({additionalCitations.length})
                      </p>
                      {additionalCitations.map((cit, idx) => {
                        const isSelected =
                          selectedCitation?.document_id === cit.document_id &&
                          selectedCitation?.chunk_index === cit.chunk_index;
                        return (
                          <SourceRowCard
                            key={`all-${cit.document_id}-${cit.chunk_index}-${idx}`}
                            citation={cit}
                            selected={isSelected}
                            onClick={() => {
                              onSelectCitation?.(cit);
                              onTabChange?.('preview');
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Document Chunk Preview & Original Download */}
        {activeTab === 'preview' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {!selectedCitation ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-[var(--text-02)]">
                <FileText className="mb-2 h-7 w-7 text-[var(--text-02)]" />
                Click any citation pill like <strong>[1]</strong> or a source row to inspect its
                full extracted document context here.
              </div>
            ) : (
              <>
                <div className="border-b border-[var(--border-01)] bg-[var(--background-tint-01)] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <SourceTypeIcon
                        sourceType={selectedCitation.source_type}
                        className="h-4 w-4 shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-xs font-bold text-[var(--text-05)]">
                          {formatSourceTitle(selectedCitation)}
                        </h3>
                        <p className="text-[11px] text-[var(--text-03)]">
                          {formatSourceOrigin(selectedCitation)} • Chunk #
                          {selectedCitation.chunk_index}
                          {selectedCitation.updated_at
                            ? ` • ${formatRelativeTime(selectedCitation.updated_at)}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {selectedCitation.source_url && (
                        <a
                          href={selectedCitation.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open external source URL"
                          className="cube-btn-secondary px-2 py-1 text-[11px]"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={downloadingId === selectedCitation.document_id}
                        onClick={() => handleDownloadSource(selectedCitation)}
                        title="Download original file"
                        className="cube-btn-secondary px-2 py-1 text-[11px]"
                      >
                        {downloadingId === selectedCitation.document_id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        <span>Download</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                  {chunksQuery.isLoading ? (
                    <div className="flex items-center justify-center py-10 text-xs text-[var(--text-03)]">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[var(--theme-primary-05)]" />
                      Loading document chunks...
                    </div>
                  ) : chunks.length === 0 ? (
                    <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-3 text-xs leading-relaxed text-[var(--text-04)]">
                      <p className="mb-1 text-[11px] font-semibold text-[var(--theme-primary-05)]">
                        Cited Excerpt (Chunk #{selectedCitation.chunk_index})
                      </p>
                      {selectedCitation.snippet}
                    </div>
                  ) : (
                    chunks.map((ch) => {
                      const isCitedChunk = ch.chunk_index === selectedCitation.chunk_index;
                      return (
                        <div
                          key={ch.id || ch.chunk_index}
                          className={`rounded-xl border p-3 text-xs leading-relaxed transition-colors ${
                            isCitedChunk
                              ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] text-[var(--text-05)]'
                              : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-04)]'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between text-[10px] font-semibold">
                            <span
                              className={
                                isCitedChunk
                                  ? 'text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                                  : 'text-[var(--text-02)]'
                              }
                            >
                              Chunk #{ch.chunk_index}
                            </span>
                            {isCitedChunk && (
                              <span className="inline-flex items-center gap-1 rounded bg-[var(--theme-primary-05)] px-1.5 py-0.5 text-[10px] text-white">
                                <Sparkles className="h-2.5 w-2.5" />
                                Cited Match
                              </span>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap">{ch.content}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 3: Code & Interactive Preview Artifacts */}
        {activeTab === 'artifacts' && (
          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {artifacts.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-02)]">
                No multi-line code or interactive HTML/SVG outputs generated yet in this chat.
              </div>
            ) : (
              artifacts.map((art) => {
                const mode =
                  artifactViewModes[art.id] ||
                  (art.language === 'html' || art.language === 'svg' ? 'preview' : 'code');
                const runRes = sandboxRuns[art.id];
                const isPersisted =
                  art.messageId && !String(art.messageId).startsWith('temp-');

                return (
                  <div
                    key={art.id}
                    className="overflow-hidden rounded-xl border border-[var(--border-01)] bg-[#0d1117] text-zinc-100"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#161b22] px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <FileCode2 className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
                        <span className="font-semibold">{art.title}</span>
                        <span className="text-[10px] text-zinc-400">{art.lineCount}L</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {(art.language === 'html' || art.language === 'svg') && (
                          <button
                            type="button"
                            onClick={() =>
                              setArtifactViewModes((prev) => ({
                                ...prev,
                                [art.id]: mode === 'preview' ? 'code' : 'preview',
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] text-zinc-200 hover:bg-white/20"
                          >
                            {mode === 'preview' ? (
                              <>
                                <Code2 className="h-3 w-3" />
                                <span>Code</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3 text-sky-400" />
                                <span>Preview</span>
                              </>
                            )}
                          </button>
                        )}

                        {art.isPython && (
                          <button
                            type="button"
                            disabled={runningArtifactId === art.id}
                            onClick={() => handleRunPythonArtifact(art)}
                            className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                          >
                            {runningArtifactId === art.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )}
                            <span>Run</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleCopyArtifact(art)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-300 hover:bg-white/10 hover:text-white"
                          title="Copy source"
                        >
                          {copiedArtifactId === art.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadArtifact(art)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-300 hover:bg-white/10 hover:text-white"
                          title="Download artifact"
                        >
                          <Download className="h-3 w-3" />
                        </button>

                        {isPersisted && (
                          <Link
                            to={`/artifacts/${art.messageId}/${art.artifactIndex}`}
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-300 hover:bg-white/10 hover:text-white"
                            title="Open dedicated artifact view"
                          >
                            <Maximize2 className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>

                    {mode === 'preview' && (art.language === 'html' || art.language === 'svg') ? (
                      <iframe
                        title={art.title}
                        sandbox="allow-scripts"
                        srcDoc={
                          art.language === 'svg'
                            ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#09090b;color:#f4f4f5;">${art.code}</body></html>`
                            : art.code
                        }
                        className="h-72 w-full bg-white"
                      />
                    ) : (
                      <pre className="max-h-72 overflow-auto p-3 font-mono text-[11px] leading-relaxed">
                        <code>{art.code}</code>
                      </pre>
                    )}

                    {runRes && (
                      <div className="border-t border-white/10 bg-[#090d13] px-3 py-2 font-mono text-[11px]">
                        <div className="mb-1 flex items-center justify-between text-[10px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-zinc-300">
                            <Terminal className="h-3 w-3 text-emerald-400" />
                            <span>
                              Sandbox {runRes.success ? 'Succeeded' : `Failed (exit ${runRes.exit_code})`}
                            </span>
                          </span>
                          <span className="text-zinc-500">{runRes.duration_ms}ms</span>
                        </div>
                        {runRes.stdout && (
                          <pre className="whitespace-pre-wrap text-emerald-300">{runRes.stdout}</pre>
                        )}
                        {runRes.stderr && (
                          <pre className="mt-1 whitespace-pre-wrap text-rose-400">{runRes.stderr}</pre>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function SourceRowCard({ citation, selected = false, onClick }) {
  const title = formatSourceTitle(citation);
  const origin = formatSourceOrigin(citation);
  const relTime = formatRelativeTime(citation.updated_at);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-xl p-2.5 text-left transition-colors ${
        selected
          ? 'bg-[var(--theme-primary-01)] ring-1 ring-[var(--theme-primary-05)]/40'
          : 'hover:bg-[var(--background-tint-01)]'
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <SourceTypeIcon sourceType={citation.source_type} className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate text-[13px] font-semibold text-[var(--text-05)]">{title}</span>
        </div>
        {citation.citationNumber && (
          <span className="shrink-0 rounded bg-[var(--theme-primary-01)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
            [{citation.citationNumber}]
          </span>
        )}
      </div>
      <p className="mb-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--text-02)]">
        {relTime && <span>{relTime} •</span>}
        <span>{origin}</span>
        <span>• Chunk {citation.chunk_index}</span>
        {typeof citation.score === 'number' && (
          <span>• {(citation.score * 100).toFixed(0)}%</span>
        )}
      </p>
      <p className="line-clamp-2 text-[12px] leading-relaxed text-[var(--text-03)]">
        {citation.snippet}
      </p>
    </button>
  );
}
