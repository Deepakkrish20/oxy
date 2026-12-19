import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { ChatRightPanel } from '@/features/chat/components/ChatRightPanel';
import {
  formatSourceTitle,
  getSourceMeta,
} from '@/features/chat/components/sourceFormatters';
import { SourceTypeIcon } from '@/features/chat/components/sourceUtils';
import { SearchResultCard } from '@/features/search/components/SearchResultCard';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';
import { useSemanticSearchMutation } from '@/hooks/useSearchQueries';

const TIME_OPTIONS = [
  { value: 'all', label: 'Any time' },
  { value: 'day', label: 'Past 24h' },
  { value: 'week', label: 'Past week' },
  { value: 'month', label: 'Past month' },
  { value: 'year', label: 'Past year' },
];

const QUICK_SEARCHES = [
  'Remote work and home office policy',
  'Expense reimbursement guidelines',
  'Security & MFA onboarding rules',
];

const RESULTS_PER_PAGE = 8;

export function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [selectedKbId, setSelectedKbId] = useState('');
  const [mode, setMode] = useState('hybrid');
  const [timeRange, setTimeRange] = useState('all');
  const [selectedSourceTypes, setSelectedSourceTypes] = useState([]);
  const [useReranker, setUseReranker] = useState(true);
  const [expandQuery, setExpandQuery] = useState(true);
  const [page, setPage] = useState(1);
  const [previewItem, setPreviewItem] = useState(null);

  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const searchMutation = useSemanticSearchMutation();
  const knowledgeBases = knowledgeBasesQuery.data?.data?.items || [];
  const launchedInitialRef = useRef(false);

  const runSearch = async (overrides = {}) => {
    const q = (overrides.query ?? query).trim();
    if (!q) return;

    const nextMode = overrides.mode ?? mode;
    const nextKb = overrides.kbId ?? selectedKbId;
    const nextTime = overrides.timeRange ?? timeRange;
    const nextTypes = overrides.sourceTypes ?? selectedSourceTypes;
    const nextReranker = overrides.useReranker ?? useReranker;
    const nextExpand = overrides.expandQuery ?? expandQuery;

    setPage(1);
    setSearchParams({ q }, { replace: true });
    await searchMutation.mutateAsync({
      query: q,
      knowledgeBaseIds: nextKb ? [nextKb] : [],
      topK: 30,
      mode: nextMode,
      sourceTypes: nextTypes,
      timeRange: nextTime,
      expandQuery: nextExpand,
      useReranker: nextReranker,
    });
  };

  useEffect(() => {
    if (initialQuery && !launchedInitialRef.current) {
      launchedInitialRef.current = true;
      runSearch({ query: initialQuery });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const data = searchMutation.data?.data || null;
  const items = useMemo(() => data?.items || [], [data]);
  const sourceCounts = useMemo(() => data?.source_counts || {}, [data]);
  const expandedQueries = data?.expanded_queries || [];
  const totalPages = Math.max(1, Math.ceil(items.length / RESULTS_PER_PAGE));
  const pagedItems = items.slice((page - 1) * RESULTS_PER_PAGE, page * RESULTS_PER_PAGE);

  const handleToggleSourceType = (st) => {
    const next = selectedSourceTypes.includes(st)
      ? selectedSourceTypes.filter((x) => x !== st)
      : [...selectedSourceTypes, st];
    setSelectedSourceTypes(next);
    if (query.trim()) {
      runSearch({ sourceTypes: next });
    }
  };

  const handleResetFilters = () => {
    setSelectedKbId('');
    setTimeRange('all');
    setSelectedSourceTypes([]);
    if (query.trim()) {
      runSearch({ kbId: '', timeRange: 'all', sourceTypes: [] });
    }
  };

  const handleSwitchToChat = () => {
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`${ROUTES.CHAT}?prompt=${encodeURIComponent(trimmed)}`);
      return;
    }
    navigate(ROUTES.CHAT);
  };

  const handleAskAiAboutHit = (item) => {
    const title = formatSourceTitle(item);
    const prompt = `Using "${title}", explain: ${query.trim() || item.content.slice(0, 120)}`;
    navigate(`${ROUTES.CHAT}?prompt=${encodeURIComponent(prompt)}`);
  };

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      <section className="flex min-w-0 flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto w-full max-w-4xl space-y-5">
          {/* Top Header + Chat / Search Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)]">
                <FileSearch className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[var(--text-05)]">
                  Enterprise Search
                </h1>
                <p className="text-xs text-[var(--text-03)]">
                  Hybrid vector + full-text retrieval with source facets and instant chunk inspection
                </p>
              </div>
            </div>

            {/* Chat / Search Mode Toggle */}
            <div
              role="tablist"
              aria-label="Workspace mode"
              className="inline-flex rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={false}
                onClick={handleSwitchToChat}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-[var(--text-03)] transition-colors hover:text-[var(--text-05)]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={true}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--theme-primary-05)] px-3 py-1 text-xs font-semibold text-white"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Search</span>
              </button>
            </div>
          </div>

          {/* Search Query Box & Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch();
            }}
            className="cube-surface space-y-3 p-4"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[var(--text-02)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search policies, architecture docs, technical specs, notes..."
                  aria-label="Enterprise search query"
                  className="cube-input py-2.5 pl-9 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={searchMutation.isPending || !query.trim()}
                className="cube-btn-primary shrink-0 px-5"
              >
                {searchMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>Search</span>
              </button>
            </div>

            {/* Filter & Retrieval Options Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-01)] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedKbId}
                  onChange={(e) => {
                    const kbId = e.target.value;
                    setSelectedKbId(kbId);
                    if (query.trim()) runSearch({ kbId });
                  }}
                  aria-label="Filter by knowledge base"
                  className="cube-input w-auto py-1 text-xs"
                >
                  <option value="">All Knowledge Bases</option>
                  {knowledgeBases.map((kb) => (
                    <option key={kb.id} value={kb.id}>
                      {kb.name}
                    </option>
                  ))}
                </select>

                <select
                  value={mode}
                  onChange={(e) => {
                    const nextMode = e.target.value;
                    setMode(nextMode);
                    if (query.trim()) runSearch({ mode: nextMode });
                  }}
                  aria-label="Search retrieval mode"
                  className="cube-input w-auto py-1 text-xs"
                >
                  <option value="hybrid">Hybrid (RRF)</option>
                  <option value="vector">Vector Semantic</option>
                  <option value="keyword">Keyword Only</option>
                </select>

                <div className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[var(--text-02)]" />
                  <select
                    value={timeRange}
                    onChange={(e) => {
                      const nextTime = e.target.value;
                      setTimeRange(nextTime);
                      if (query.trim()) runSearch({ timeRange: nextTime });
                    }}
                    aria-label="Filter by recency"
                    className="cube-input w-auto py-1 text-xs"
                  >
                    {TIME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-03)]">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={expandQuery}
                    onChange={(e) => setExpandQuery(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
                  />
                  <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                  <span>Expand Query</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={useReranker}
                    onChange={(e) => setUseReranker(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
                  />
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                  <span>Rerank</span>
                </label>
              </div>
            </div>
          </form>

          {/* Source Type Facet Bar with Counts */}
          {Object.keys(sourceCounts).length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSourceTypes([]);
                    if (query.trim()) runSearch({ sourceTypes: [] });
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    selectedSourceTypes.length === 0
                      ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)] text-white'
                      : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  All Sources ({Object.values(sourceCounts).reduce((a, b) => a + b, 0)})
                </button>

                {Object.entries(sourceCounts).map(([st, count]) => {
                  const active = selectedSourceTypes.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleToggleSourceType(st)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]'
                          : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      <SourceTypeIcon sourceType={st} className="h-3.5 w-3.5" />
                      <span>
                        {getSourceMeta(st).label} ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              {(selectedSourceTypes.length > 0 || timeRange !== 'all' || selectedKbId) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-03)] hover:text-[var(--text-05)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          )}

          {searchMutation.isError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
              {searchMutation.error?.message || 'Search failed. Please try again.'}
            </div>
          )}

          {/* Initial Empty State vs Results */}
          {!data && !searchMutation.isPending ? (
            <div className="cube-surface flex flex-col items-center justify-center p-10 text-center">
              <FileSearch className="mb-3 h-9 w-9 text-[var(--theme-primary-05)]" />
              <h2 className="text-base font-semibold text-[var(--text-05)]">
                Search across your workspace documents
              </h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-03)]">
                Instant permission-scoped results ranked by semantic + keyword matching. Click any
                hit to inspect full chunks or launch a grounded AI chat.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {QUICK_SEARCHES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setQuery(sample);
                      runSearch({ query: sample });
                    }}
                    className="rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-1.5 text-xs font-medium text-[var(--text-04)] hover:border-[var(--theme-primary-05)] hover:text-[var(--text-05)]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : searchMutation.isPending ? (
            <div className="flex items-center justify-center py-14 text-sm text-[var(--text-03)]">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--theme-primary-05)]" />
              Searching indexed enterprise chunks...
            </div>
          ) : items.length === 0 ? (
            <div className="cube-surface flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-semibold text-[var(--text-05)]">
                No matching chunks found
              </p>
              <p className="mt-1 text-xs text-[var(--text-03)]">
                Try broader keywords, switch retrieval mode to Keyword, or clear time/source
                filters.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="cube-btn-secondary mt-4 text-xs"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-03)]">
                <span>
                  Found <strong className="text-[var(--text-05)]">{data.total}</strong> ranked chunk
                  {data.total === 1 ? '' : 's'} ({data.mode}
                  {data.reranked ? ' + reranked' : ''})
                </span>
                {expandedQueries.length > 0 && (
                  <span className="text-[11px] text-[var(--text-02)]">
                    Expanded: {expandedQueries[0]}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {pagedItems.map((item, idx) => (
                  <SearchResultCard
                    key={`${item.document_id}-${item.chunk_index}-${idx}`}
                    item={item}
                    selected={
                      previewItem?.document_id === item.document_id &&
                      previewItem?.chunk_index === item.chunk_index
                    }
                    onPreview={(hit) => setPreviewItem(hit)}
                    onAskAi={handleAskAiAboutHit}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="cube-btn-secondary px-3 py-1 text-xs disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono text-xs text-[var(--text-03)]">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="cube-btn-secondary px-3 py-1 text-xs disabled:opacity-40"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Reused Resizable Right Panel for Full Document Chunk Preview & Download */}
      <ChatRightPanel
        open={Boolean(previewItem)}
        activeTab="preview"
        onTabChange={() => {}}
        onClose={() => setPreviewItem(null)}
        messages={[]}
        selectedCitation={
          previewItem
            ? {
                ...previewItem,
                snippet: previewItem.content,
              }
            : null
        }
      />
    </div>
  );
}
