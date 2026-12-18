import { useState } from 'react';
import { FileText, Loader2, Search } from 'lucide-react';

export function SemanticSearchPanel({
  knowledgeBases,
  isSearching,
  searchResults,
  searchError,
  onSearch,
}) {
  const [query, setQuery] = useState('');
  const [selectedKbId, setSelectedKbId] = useState('');
  const [topK, setTopK] = useState(5);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!query.trim()) return;
    onSearch({
      query: query.trim(),
      knowledgeBaseIds: selectedKbId ? [selectedKbId] : [],
      topK,
    });
  };

  return (
    <section className="theme-transition rounded-2xl border border-slate-200/85 bg-white/90 p-5 shadow-xs backdrop-blur-xl sm:p-6 dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-lg dark:shadow-black/30">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-sky-500/15 dark:text-sky-300">
          <Search className="h-4.5 w-4.5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Direct Semantic Document Search
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Search across indexed knowledge base vectors using meaning-based embeddings.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-12">
        <input
          type="text"
          required
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search concepts, policies, architecture notes..."
          aria-label="Semantic search query"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm md:col-span-6 dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />

        <select
          value={selectedKbId}
          onChange={(event) => setSelectedKbId(event.target.value)}
          aria-label="Filter semantic search by knowledge base"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none md:col-span-3 dark:border-sky-400/25 dark:bg-[#0d1d42] dark:text-slate-100"
        >
          <option value="">All Knowledge Bases</option>
          {knowledgeBases.map((kb) => (
            <option key={kb.id} value={kb.id}>
              {kb.name}
            </option>
          ))}
        </select>

        <select
          value={topK}
          onChange={(event) => setTopK(Number(event.target.value))}
          aria-label="Number of search results"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none md:col-span-1 dark:border-sky-400/25 dark:bg-[#0d1d42] dark:text-slate-100"
        >
          <option value={5}>Top 5</option>
          <option value={10}>Top 10</option>
          <option value={20}>Top 20</option>
        </select>

        <button
          type="submit"
          disabled={isSearching || !query.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 md:col-span-2"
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
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
          {searchError}
        </p>
      )}

      {searchResults && (
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Found{' '}
              <strong className="text-slate-800 dark:text-slate-200">{searchResults.total}</strong>{' '}
              matching chunks
            </span>
            <span>
              Embedder: {searchResults.embedding_provider} ({searchResults.embedding_model})
            </span>
          </div>

          {searchResults.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-sky-400/20 dark:text-slate-400">
              No matching document chunks found for this query.
            </p>
          ) : (
            searchResults.items.map((item, idx) => (
              <div
                key={`${item.document_id}-${item.chunk_index}-${idx}`}
                className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-xs dark:border-sky-400/15 dark:bg-[#071128]/80"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                    <FileText className="h-3.5 w-3.5 text-blue-500 dark:text-sky-400" />
                    <span>{item.document_title || item.document_id}</span>
                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      • Chunk {item.chunk_index}
                    </span>
                  </div>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-sky-500/20 dark:text-sky-200">
                    Similarity {(item.score * 100).toFixed(1)}%
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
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
