import { Link } from 'react-router-dom';
import { BookOpen, Bot, Loader2, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function AgentGrid({ agents, knowledgeBaseMap, deletingId, onEdit, onDelete, onCreateNew }) {
  if (agents.length === 0) {
    return (
      <div className="theme-transition rounded-2xl border border-dashed border-slate-300/80 bg-white/80 p-8 text-center dark:border-sky-400/25 dark:bg-[#081533]/75">
        <Bot className="mx-auto mb-3 h-8 w-8 text-blue-500 dark:text-sky-400" />
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
          No Specialized Agents Yet
        </h4>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Create a custom assistant with tailored instructions and knowledge base access.
        </p>
        <button
          type="button"
          onClick={onCreateNew}
          className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Create Agent
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {agents.map((agent) => {
        const isDeleting = deletingId === agent.id;
        const assignedKbs = agent.knowledge_base_ids || [];

        return (
          <article
            key={agent.id}
            className="theme-transition flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white/90 p-5 shadow-xs backdrop-blur-xl hover:border-blue-300 dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-lg dark:shadow-black/30 dark:hover:border-sky-400/45"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {agent.name}
                    </h4>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {assignedKbs.length > 0
                        ? `${assignedKbs.length} assigned KB${assignedKbs.length === 1 ? '' : 's'}`
                        : 'All accessible KBs'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(agent)}
                    aria-label={`Edit ${agent.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => onDelete(agent)}
                    aria-label={`Delete ${agent.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {agent.description || agent.system_prompt}
              </p>

              {assignedKbs.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {assignedKbs.map((kbId) => (
                    <span
                      key={kbId}
                      className="inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50/80 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:border-sky-400/25 dark:bg-sky-500/15 dark:text-sky-300"
                    >
                      <BookOpen className="h-2.5 w-2.5" />
                      {knowledgeBaseMap[kbId] || 'Knowledge Base'}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] dark:border-sky-400/15">
              <span className="text-slate-500 dark:text-slate-400">
                {agent.allow_general_fallback ? 'Fallback On' : 'Strict Grounded'}
              </span>
              <Link
                to={`${ROUTES.CHAT}?agentId=${agent.id}`}
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 dark:text-sky-400 dark:hover:text-sky-300"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Chat with Agent</span>
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
