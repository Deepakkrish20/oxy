import { useState } from 'react';
import { FileText, Loader2, Search, SlidersHorizontal } from 'lucide-react';

export function SemanticSearchPanel({
  knowledgeBases,
  isSearching,
  searchResults,
  searchError,
  onSearch,
}) {
  const [query, setQuery] = useState('');
  const [selectedKbId, setSelectedKbId] = useState('');
  const [mode, setMode] = useState('hybrid');
  const [useReranker, setUseReranker] = useState(true);
  const [topK, setTopK] = useState(5);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!query.trim()) return;
    onSearch({
      query: query.trim(),
      knowledgeBaseIds: selectedKbId ? [selectedKbId] : [],
      topK,
      mode,
      useReranker,
    });
  };

  return (
    <section className="theme-transition onyx-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)]">
            <Search className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--text-05)]">
              Hybrid &amp; Semantic Document Search
            </h3>
            <p className="text-xs text-[var(--text-03)]">
              Combines dense vector embeddings, PostgreSQL full-text search (RRF), and cross-signal
              reranking.
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--text-04)]">
          <input
            type="checkbox"
            checked={useReranker}
            onChange={(event) => setUseReranker(event.target.checked)}
            className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
          />
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
          <span>Rerank Results</span>
        </label>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-12">
        <input
          type="text"
          required
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search concepts, exact codes, policies, architecture notes..."
          aria-label="Semantic search query"
          className="onyx-input text-xs sm:text-sm md:col-span-5"
        />

        <select
          value={selectedKbId}
          onChange={(event) => setSelectedKbId(event.target.value)}
          aria-label="Filter search by knowledge base"
          className="cube-input text-xs font-medium md:col-span-2"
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
          onChange={(event) => setMode(event.target.value)}
          aria-label="Search retrieval mode"
          className="cube-input text-xs font-medium md:col-span-2"
        >
          <option value="hybrid">Hybrid (RRF)</option>
          <option value="vector">Vector Semantic</option>
          <option value="keyword">Keyword Only</option>
        </select>

        <select
          value={topK}
          onChange={(event) => setTopK(Number(event.target.value))}
          aria-label="Number of search results"
          className="cube-input text-xs font-medium md:col-span-1"
        >
          <option value={5}>Top 5</option>
          <option value={10}>Top 10</option>
          <option value={20}>Top 20</option>
        </select>

        <button
          type="submit"
          disabled={isSearching || !query.trim()}
          className="onyx-btn-primary md:col-span-2"
        >
          {isSearching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          <span>Search</span>
        </button>
      </form>

      {searchError && (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
          {searchError}
        </p>
      )}

      {searchResults && (
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>
              Found{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">{searchResults.total}</strong>{' '}
              matching chunks &bull; Mode:{' '}
              <strong className="uppercase">{searchResults.mode || mode}</strong>
              {searchResults.reranked ? ' (Reranked)' : ''}
            </span>
            <span>
              Embedder: {searchResults.embedding_provider} ({searchResults.embedding_model})
            </span>
          </div>

          {searchResults.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 py-6 text-center text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
              No matching document chunks found for this query.
            </p>
          ) : (
            searchResults.items.map((item, idx) => (
              <div
                key={`${item.document_id}-${item.chunk_index}-${idx}`}
                className="onyx-subsurface p-3.5 text-xs"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-100">
                    <FileText className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                    <span>{item.document_title || item.document_id}</span>
                    <span className="text-[11px] font-normal text-[var(--text-03)]">
                      &bull; Chunk {item.chunk_index}
                    </span>
                  </div>
                  <span className="rounded-full bg-[var(--theme-primary-01)] px-2 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)]">
                    Score {(item.score * 100).toFixed(1)}%
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {item.content}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
