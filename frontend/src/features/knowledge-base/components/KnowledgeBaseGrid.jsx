import { Link } from 'react-router-dom';
import { BookOpen, FileText, Loader2, Pencil, Trash2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function KnowledgeBaseGrid({ knowledgeBases, deletingId, onEdit, onDelete, onCreateNew }) {
  if (knowledgeBases.length === 0) {
    return (
      <div className="theme-transition cube-surface border-dashed p-8 text-center">
        <BookOpen className="mx-auto mb-3 h-8 w-8 text-[var(--theme-primary-05)]" />
        <h4 className="text-sm font-bold text-[var(--text-05)]">No Knowledge Bases Yet</h4>
        <p className="mt-1 text-xs text-[var(--text-03)]">
          Create your first collection to organize documents and ground AI chat answers.
        </p>
        <button type="button" onClick={onCreateNew} className="onyx-btn-primary mt-4">
          Create Knowledge Base
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {knowledgeBases.map((kb) => {
        const isDeleting = deletingId === kb.id;
        return (
          <article
            key={kb.id}
            className="theme-transition onyx-surface flex flex-col justify-between p-5 hover:border-[var(--border-02)]"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)]">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-zinc-900 dark:text-white">{kb.name}</h4>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      <FileText className="h-3 w-3" />
                      {kb.document_count ?? 0} {kb.document_count === 1 ? 'document' : 'documents'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(kb)}
                    aria-label={`Edit ${kb.name}`}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => onDelete(kb)}
                    aria-label={`Delete ${kb.name}`}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {kb.description || 'Tenant-isolated RAG collection ready for document indexing.'}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-[11px] dark:border-white/[0.07]">
              <Link
                to={ROUTES.DOCUMENTS}
                className="font-semibold text-[var(--theme-primary-05)] hover:opacity-80"
              >
                Upload Documents &rarr;
              </Link>
              <Link
                to={ROUTES.CHAT}
                className="font-semibold text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              >
                Ask AI &rarr;
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
