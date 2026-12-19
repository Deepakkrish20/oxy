import { useState } from 'react';
import {
  ChevronDown,
  Download,
  Eye,
  History,
  ListFilter,
  Loader2,
  MoreVertical,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  formatDocumentDate,
  getFileBadge,
  getStatusPill,
  getTypePillClass,
  inferDocumentExtension,
} from '@/features/documents/components/documentBadges';

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsTable({
  documents,
  knowledgeBaseMap,
  knowledgeBases,
  kbFilter,
  onKbFilterChange,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
  onInspectDocument,
  onInspectChunks,
  onReindexDocument,
  onDownloadDocument,
  onDeleteDocument,
  reindexingDocumentId,
  deletingDocumentId,
}) {
  const [activeActionRow, setActiveActionRow] = useState(null);

  return (
    <section className="theme-transition onyx-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <History className="h-5 w-5 text-[var(--theme-primary-05)]" />
          <h3 className="text-base font-bold text-[var(--text-05)] sm:text-lg">
            Workspace Documents
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="theme-transition flex items-center gap-2 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-1.5 focus-within:border-[var(--theme-primary-05)]">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-02)]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search documents..."
              aria-label="Search documents"
              className="w-40 bg-transparent text-xs text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:outline-none sm:w-44"
            />
          </div>

          <div className="relative">
            <select
              value={kbFilter}
              onChange={(event) => onKbFilterChange(event.target.value)}
              aria-label="Filter documents by knowledge base"
              className="theme-transition appearance-none rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] py-1.5 pr-8 pl-3 text-xs font-medium text-[var(--text-04)] focus:border-[var(--theme-primary-05)] focus:outline-none"
            >
              <option value="">All Knowledge Bases</option>
              {knowledgeBases.map((kb) => (
                <option key={kb.id} value={kb.id}>
                  {kb.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-02)]" />
          </div>

          <div className="relative">
            <select
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value)}
              aria-label="Filter documents by status"
              className="theme-transition appearance-none rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] py-1.5 pr-8 pl-3 text-xs font-medium text-[var(--text-04)] focus:border-[var(--theme-primary-05)] focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="indexed">Indexed</option>
              <option value="processing">Processing</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-02)]" />
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            title="Reset filters"
            aria-label="Reset filters"
            className="theme-transition flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
          >
            <ListFilter className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200/80 text-xs font-semibold text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
              <th className="py-3 pr-4 pl-2">Document</th>
              <th className="px-4 py-3">Knowledge Base</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Uploaded On</th>
              <th className="py-3 pr-2 pl-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-sm dark:divide-white/[0.06]">
            {documents.length > 0 ? (
              documents.map((doc) => {
                const ext = inferDocumentExtension(doc);
                const kbName = knowledgeBaseMap[doc.knowledge_base_id] || 'Knowledge Base';
                const isDeleting = deletingDocumentId === doc.id;
                const isReindexing = reindexingDocumentId === doc.id;
                const sizeLabel = formatBytes(doc.file_size_bytes);

                return (
                  <tr
                    key={doc.id}
                    className="theme-transition hover:bg-zinc-50/85 dark:hover:bg-white/[0.03]"
                  >
                    <td className="py-3.5 pr-4 pl-2">
                      <div className="flex items-center gap-3">
                        {getFileBadge(ext)}
                        <div className="min-w-0">
                          <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                            {doc.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                            {sizeLabel ? `${sizeLabel} • ` : ''}
                            {doc.chunk_count ?? 0}{' '}
                            {(doc.chunk_count ?? 0) === 1 ? 'chunk' : 'chunks'}
                          </p>
                          {doc.error_message && (
                            <p
                              title={doc.error_message}
                              className="mt-0.5 max-w-xs truncate text-[11px] text-rose-600 dark:text-rose-400"
                            >
                              {doc.error_message}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      {kbName}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getTypePillClass(
                          ext
                        )}`}
                      >
                        {ext}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">{getStatusPill(doc.status)}</td>
                    <td className="px-4 py-3.5 text-xs text-zinc-600 dark:text-zinc-300">
                      {formatDocumentDate(doc.created_at)}
                    </td>
                    <td className="relative py-3.5 pr-2 pl-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {onInspectChunks && (
                          <button
                            type="button"
                            onClick={() => onInspectChunks(doc)}
                            title="Inspect extracted chunks"
                            aria-label={`Inspect chunks for ${doc.title}`}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-500/20 dark:hover:text-teal-300"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        )}

                        {onReindexDocument && (
                          <button
                            type="button"
                            disabled={isReindexing}
                            onClick={() => onReindexDocument(doc)}
                            title="Re-index document"
                            aria-label={`Re-index ${doc.title}`}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <RefreshCw
                              className={`h-4 w-4 ${isReindexing ? 'animate-spin' : ''}`}
                            />
                          </button>
                        )}

                        {onDownloadDocument && (
                          <button
                            type="button"
                            onClick={() => onDownloadDocument(doc)}
                            title="Download original file"
                            aria-label={`Download ${doc.title}`}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => onDeleteDocument(doc)}
                          title="Delete document"
                          aria-label={`Delete ${doc.title}`}
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                        >
                          {isDeleting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setActiveActionRow((prev) => (prev === doc.id ? null : doc.id))
                          }
                          aria-label={`More actions for ${doc.title}`}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>

                      {activeActionRow === doc.id && (
                        <div className="theme-transition absolute top-11 right-4 z-20 w-44 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-1.5 text-left shadow-[var(--shadow-box-01)] dark:bg-[var(--background-tint-02)]">
                          <button
                            type="button"
                            onClick={() => {
                              onInspectDocument(doc, ext);
                              setActiveActionRow(null);
                            }}
                            className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-02)] dark:hover:bg-[var(--background-tint-03)]"
                          >
                            View storage details
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400"
                >
                  No documents found. Upload a file above to start indexing!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
