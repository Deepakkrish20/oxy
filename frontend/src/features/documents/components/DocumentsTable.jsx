import { useState } from 'react';
import {
  ChevronDown,
  History,
  ListFilter,
  Loader2,
  MoreVertical,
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
  onDeleteDocument,
  deletingDocumentId,
}) {
  const [activeActionRow, setActiveActionRow] = useState(null);

  return (
    <section className="theme-transition rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm backdrop-blur-xl sm:p-5 dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
      {/* Table Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <History className="h-5 w-5 text-slate-700 dark:text-slate-200" />
          <h3 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
            Workspace Documents
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search input */}
          <div className="theme-transition flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/85 px-3 py-1.5 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-sky-400/20 dark:bg-[#0d1d42]/85">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search documents..."
              aria-label="Search documents"
              className="w-40 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none sm:w-44 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>

          {/* Knowledge Base filter */}
          <div className="relative">
            <select
              value={kbFilter}
              onChange={(event) => onKbFilterChange(event.target.value)}
              aria-label="Filter documents by knowledge base"
              className="theme-transition appearance-none rounded-xl border border-slate-200/90 bg-slate-50/85 py-1.5 pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-blue-400 focus:outline-none dark:border-sky-400/20 dark:bg-[#0d1d42]/85 dark:text-slate-200"
            >
              <option value="">All Knowledge Bases</option>
              {knowledgeBases.map((kb) => (
                <option key={kb.id} value={kb.id}>
                  {kb.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>

          {/* Status filter dropdown */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value)}
              aria-label="Filter documents by status"
              className="theme-transition appearance-none rounded-xl border border-slate-200/90 bg-slate-50/85 py-1.5 pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-blue-400 focus:outline-none dark:border-sky-400/20 dark:bg-[#0d1d42]/85 dark:text-slate-200"
            >
              <option value="all">All Status</option>
              <option value="indexed">Indexed</option>
              <option value="processing">Processing</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            title="Reset filters"
            aria-label="Reset filters"
            className="theme-transition flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50/85 text-slate-600 hover:bg-slate-100 dark:border-sky-400/20 dark:bg-[#0d1d42]/85 dark:text-slate-300 dark:hover:bg-[#13295c]"
          >
            <ListFilter className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Documents Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200/80 text-xs font-semibold text-slate-500 dark:border-sky-400/15 dark:text-slate-400">
              <th className="py-3 pl-2 pr-4">Document</th>
              <th className="px-4 py-3">Knowledge Base</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Uploaded On</th>
              <th className="py-3 pl-4 pr-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm dark:divide-sky-400/10">
            {documents.length > 0 ? (
              documents.map((doc) => {
                const ext = inferDocumentExtension(doc);
                const kbName = knowledgeBaseMap[doc.knowledge_base_id] || 'Knowledge Base';
                const isDeleting = deletingDocumentId === doc.id;

                return (
                  <tr
                    key={doc.id}
                    className="theme-transition hover:bg-slate-50/85 dark:hover:bg-white/4"
                  >
                    <td className="py-3.5 pl-2 pr-4">
                      <div className="flex items-center gap-3">
                        {getFileBadge(ext)}
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {doc.title}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-300">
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
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {formatDocumentDate(doc.created_at)}
                    </td>
                    <td className="relative py-3.5 pl-4 pr-2 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => onDeleteDocument(doc)}
                          title="Delete document"
                          aria-label={`Delete ${doc.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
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
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </div>

                      {activeActionRow === doc.id && (
                        <div className="theme-transition absolute right-4 top-11 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-lg dark:border-sky-400/25 dark:bg-[#0d1d42]">
                          <button
                            type="button"
                            onClick={() => {
                              onInspectDocument(doc, ext);
                              setActiveActionRow(null);
                            }}
                            className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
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
                  className="py-10 text-center text-xs text-slate-500 dark:text-slate-400"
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
