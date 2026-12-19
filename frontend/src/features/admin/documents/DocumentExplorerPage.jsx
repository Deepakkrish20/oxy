import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSearch,
  Layers,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { formatRelativeTime, getSourceMeta } from '@/features/chat/components/sourceFormatters';
import {
  useDocumentChunksQuery,
  useReindexDocumentMutation,
  useUpdateDocumentMutation,
} from '@/hooks/useDocumentQueries';
import {
  useDocumentSetsQuery,
  useExplorerDocumentsListQuery,
} from '@/hooks/useDocumentAdminQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';
import { documentAdminService } from '@/services/documentAdminService';

const VISIBILITY_TABS = [
  { id: 'all', label: 'All Documents' },
  { id: 'visible', label: 'Visible Only' },
  { id: 'hidden', label: 'Hidden Only' },
];

const SOURCE_FILTER_OPTIONS = [
  { id: 'pdf', label: 'PDF' },
  { id: 'word', label: 'Word' },
  { id: 'web', label: 'Web' },
  { id: 'sheet', label: 'Sheets' },
  { id: 'slides', label: 'Slides' },
];

function ScoreControl({ documentId, score, disabled, onScoreChange }) {
  const numeric = Number(score || 0);
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-1.5 py-0.5 text-xs">
      <span className="mr-0.5 text-[11px] text-[var(--text-03)]">Boost</span>
      <button
        type="button"
        disabled={disabled || numeric <= -10}
        onClick={() => onScoreChange(documentId, Math.max(-10, numeric - 1))}
        aria-label="Decrease document boost"
        className="rounded p-0.5 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] disabled:opacity-40"
      >
        <Minus className="h-3 w-3" />
      </button>
      <span
        className={`min-w-5 text-center font-mono text-[11px] font-bold ${
          numeric > 0
            ? 'text-emerald-400'
            : numeric < 0
              ? 'text-rose-400'
              : 'text-[var(--text-04)]'
        }`}
      >
        {numeric > 0 ? `+${numeric}` : numeric}
      </span>
      <button
        type="button"
        disabled={disabled || numeric >= 10}
        onClick={() => onScoreChange(documentId, Math.min(10, numeric + 1))}
        aria-label="Increase document boost"
        className="rounded p-0.5 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] disabled:opacity-40"
      >
        <Plus className="h-3 w-3" />
      </button>
    </div>
  );
}

export function DocumentExplorerPage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedKbId, setSelectedKbId] = useState('');
  const [selectedSetId, setSelectedSetId] = useState('');
  const [visibility, setVisibility] = useState('all');
  const [selectedSourceTypes, setSelectedSourceTypes] = useState([]);
  const [inspectDocId, setInspectDocId] = useState(null);
  const [semanticHits, setSemanticHits] = useState(null);
  const [searchingSemantic, setSearchingSemantic] = useState(false);
  const [banner, setBanner] = useState(null);

  const kbsQuery = useKnowledgeBasesQuery();
  const setsQuery = useDocumentSetsQuery();
  const docsListQuery = useExplorerDocumentsListQuery({
    knowledgeBaseId: selectedKbId,
    visibility,
    q: debouncedQuery,
  });
  const chunksQuery = useDocumentChunksQuery(inspectDocId);

  const updateMutation = useUpdateDocumentMutation();
  const reindexMutation = useReindexDocumentMutation();

  const kbs = useMemo(() => kbsQuery.data?.data?.items || [], [kbsQuery.data]);
  const kbMap = useMemo(() => {
    const m = {};
    kbs.forEach((kb) => {
      m[kb.id] = kb.name;
    });
    return m;
  }, [kbs]);
  const docSets = useMemo(() => setsQuery.data?.data?.items || [], [setsQuery.data]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [query]);

  // Run Onyx-style live semantic search with include_hidden=true when a search query is entered
  useEffect(() => {
    let active = true;
    const runSearch = async () => {
      if (!debouncedQuery) {
        setSemanticHits(null);
        return;
      }
      setSearchingSemantic(true);
      try {
        const res = await documentAdminService.searchDocumentsForExplorer({
          query: debouncedQuery,
          knowledge_base_ids: selectedKbId ? [selectedKbId] : [],
          document_set_ids: selectedSetId ? [selectedSetId] : [],
          source_types: selectedSourceTypes,
          include_hidden: visibility !== 'visible',
          hidden_only: visibility === 'hidden',
          top_k: 25,
          mode: 'hybrid',
          use_reranker: true,
        });
        if (active) {
          setSemanticHits(res?.data?.items || []);
        }
      } catch {
        if (active) setSemanticHits([]);
      } finally {
        if (active) setSearchingSemantic(false);
      }
    };
    runSearch();
    return () => {
      active = false;
    };
  }, [debouncedQuery, selectedKbId, selectedSetId, selectedSourceTypes, visibility]);

  const browseDocs = useMemo(() => docsListQuery.data?.data?.items || [], [docsListQuery.data]);

  // Group semantic chunk hits by document_id when in search mode so each document shows cleanly
  const displayRows = useMemo(() => {
    if (debouncedQuery && semanticHits !== null) {
      const seen = new Map();
      semanticHits.forEach((hit) => {
        if (!seen.has(hit.document_id)) {
          seen.set(hit.document_id, {
            id: hit.document_id,
            title: hit.document_title || hit.document_id,
            knowledge_base_id: hit.knowledge_base_id,
            knowledge_base_name: hit.knowledge_base_name,
            source_type: hit.source_type || 'file',
            source_url: hit.source_url,
            updated_at: hit.updated_at,
            boost: hit.boost ?? 0,
            is_hidden: Boolean(hit.is_hidden),
            score: hit.score,
            blurb: hit.content,
            status: 'indexed',
          });
        }
      });
      return Array.from(seen.values());
    }

    return browseDocs.map((doc) => ({
      id: doc.id,
      title: doc.title,
      knowledge_base_id: doc.knowledge_base_id,
      knowledge_base_name: kbMap[doc.knowledge_base_id] || 'Knowledge Base',
      source_type: doc.content_type?.includes('pdf')
        ? 'pdf'
        : doc.content_type?.includes('word')
          ? 'word'
          : 'file',
      source_url: null,
      updated_at: doc.updated_at,
      boost: doc.boost ?? 0,
      is_hidden: Boolean(doc.is_hidden),
      score: null,
      blurb: `${doc.chunk_count} chunk(s) · Status: ${doc.status}`,
      status: doc.status,
    }));
  }, [debouncedQuery, semanticHits, browseDocs, kbMap]);

  const refreshActiveView = async () => {
    await docsListQuery.refetch();
    if (debouncedQuery) {
      setDebouncedQuery((prev) => `${prev}`);
      try {
        const res = await documentAdminService.searchDocumentsForExplorer({
          query: debouncedQuery,
          knowledge_base_ids: selectedKbId ? [selectedKbId] : [],
          document_set_ids: selectedSetId ? [selectedSetId] : [],
          source_types: selectedSourceTypes,
          include_hidden: visibility !== 'visible',
          hidden_only: visibility === 'hidden',
          top_k: 25,
          mode: 'hybrid',
          use_reranker: true,
        });
        setSemanticHits(res?.data?.items || []);
      } catch {
        // Ignore transient refresh failure
      }
    }
  };

  const handleScoreChange = async (documentId, nextBoost) => {
    try {
      await updateMutation.mutateAsync({
        documentId,
        payload: { boost: nextBoost },
      });
      await refreshActiveView();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to update boost.',
      });
    }
  };

  const handleToggleHidden = async (docRow) => {
    try {
      await updateMutation.mutateAsync({
        documentId: docRow.id,
        payload: { is_hidden: !docRow.is_hidden },
      });
      await refreshActiveView();
      setBanner({
        type: 'success',
        text: docRow.is_hidden
          ? `Unhid "${docRow.title}" for RAG and Search.`
          : `Hid "${docRow.title}" from RAG and Search.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to update visibility.',
      });
    }
  };

  const handleReindex = async (docRow) => {
    try {
      await reindexMutation.mutateAsync(docRow.id);
      setBanner({ type: 'success', text: `Queued re-indexing for "${docRow.title}".` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to queue re-index.',
      });
    }
  };

  const toggleSourceType = (st) => {
    setSelectedSourceTypes((prev) =>
      prev.includes(st) ? prev.filter((item) => item !== st) : [...prev, st]
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-12">
      {/* Header matching Onyx Document Explorer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <FileSearch className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Document Explorer
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Inspect indexed documents, tune search boost weights (-10 to +10), hide documents from RAG, or re-index.
            </p>
          </div>
        </div>

        <Link to={ROUTES.DOCUMENTS} className="cube-btn-secondary text-xs">
          <Upload className="h-3.5 w-3.5" />
          <span>Upload Documents</span>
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

      {/* Search + Horizontal Filters (Onyx Explorer pattern) */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search document titles or test hybrid retrieval ranking..."
            aria-label="Search documents in explorer"
            className="cube-input py-2 !pl-9 text-xs sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedKbId}
            onChange={(e) => setSelectedKbId(e.target.value)}
            aria-label="Filter by Knowledge Base"
            className="cube-input w-auto min-w-44 py-1.5 text-xs"
          >
            <option value="">All Knowledge Bases</option>
            {kbs.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name}
              </option>
            ))}
          </select>

          <select
            value={selectedSetId}
            onChange={(e) => setSelectedSetId(e.target.value)}
            aria-label="Filter by Document Set"
            className="cube-input w-auto min-w-44 py-1.5 text-xs"
          >
            <option value="">All Document Sets</option>
            {docSets.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.name}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1">
            {VISIBILITY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVisibility(tab.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  visibility === tab.id
                    ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                    : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {debouncedQuery && (
            <div className="flex flex-wrap items-center gap-1 border-l border-[var(--border-01)] pl-2">
              {SOURCE_FILTER_OPTIONS.map((opt) => {
                const active = selectedSourceTypes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleSourceType(opt.id)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                        : 'border-[var(--border-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Results List + Optional Chunk Inspector Drawer */}
      <div className={`grid gap-4 ${inspectDocId ? 'lg:grid-cols-3' : 'grid-cols-1'}`}>
        <div className={inspectDocId ? 'space-y-2.5 lg:col-span-2' : 'space-y-2.5'}>
          {docsListQuery.isLoading || searchingSemantic ? (
            <div className="cube-surface flex items-center justify-center gap-2 p-10 text-xs text-[var(--text-03)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Searching indexed workspace documents...</span>
            </div>
          ) : displayRows.length === 0 ? (
            <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
              No matching documents found for your current filters.
            </div>
          ) : (
            displayRows.map((docRow) => {
              const sourceMeta = getSourceMeta(docRow.source_type);
              return (
                <div
                  key={docRow.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    docRow.is_hidden
                      ? 'border-rose-500/30 bg-rose-950/10'
                      : 'border-[var(--border-01)] bg-[var(--background-neutral-00)]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md bg-[var(--background-tint-02)] px-2 py-0.5 text-[10px] font-semibold uppercase ${sourceMeta.colorClass}`}
                        >
                          {sourceMeta.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => setInspectDocId(docRow.id)}
                          className="truncate text-left text-sm font-bold text-[var(--text-05)] hover:text-[var(--theme-primary-04)] hover:underline"
                        >
                          {docRow.title}
                        </button>
                        {docRow.score !== null && (
                          <span className="rounded-full bg-[var(--theme-primary-05)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-04)]">
                            Score {(Number(docRow.score) * 100).toFixed(0)}%
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--text-03)]">
                        {docRow.knowledge_base_name && <span>KB: {docRow.knowledge_base_name}</span>}
                        {docRow.updated_at && (
                          <span>Updated {formatRelativeTime(docRow.updated_at)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Boost + Hide + Reindex Controls matching Onyx Explorer */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <ScoreControl
                      documentId={docRow.id}
                      score={docRow.boost}
                      disabled={updateMutation.isPending}
                      onScoreChange={handleScoreChange}
                    />

                    <button
                      type="button"
                      onClick={() => handleToggleHidden(docRow)}
                      disabled={updateMutation.isPending}
                      aria-label={docRow.is_hidden ? 'Unhide document' : 'Hide document'}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        docRow.is_hidden
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                          : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-04)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      {docRow.is_hidden ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hidden (excluded)</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Visible</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setInspectDocId(docRow.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1 text-xs text-[var(--text-04)] hover:text-[var(--text-05)]"
                    >
                      <Layers className="h-3 w-3" />
                      <span>Chunks</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleReindex(docRow)}
                      disabled={reindexMutation.isPending}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1 text-xs text-[var(--text-04)] hover:text-[var(--text-05)]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Re-index</span>
                    </button>
                  </div>

                  {docRow.blurb && (
                    <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-[var(--text-03)]">
                      {docRow.blurb}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Chunk Preview Inspector Drawer */}
        {inspectDocId && (
          <aside className="flex max-h-[75vh] flex-col rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-01)] pb-2.5">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--theme-primary-04)]" />
                <h2 className="text-xs font-semibold tracking-wider text-[var(--text-05)] uppercase">
                  Indexed Chunks
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectDocId(null)}
                aria-label="Close chunk inspector"
                className="rounded-lg p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {chunksQuery.isLoading ? (
                <p className="py-8 text-center text-xs text-[var(--text-03)]">Loading chunks...</p>
              ) : (chunksQuery.data?.data?.items || []).length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-03)]">
                  No indexed chunks available for this document yet.
                </p>
              ) : (
                chunksQuery.data.data.items.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/60 p-3 text-xs"
                  >
                    <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--text-02)]">
                      <span>CHUNK #{chunk.chunk_index + 1}</span>
                      {chunk.embedding_model && <span>{chunk.embedding_model}</span>}
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap text-[var(--text-04)]">
                      {chunk.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
