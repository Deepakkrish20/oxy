import { Link } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  FolderKanban,
  Globe,
  Loader2,
  Lock,
  MessageSquare,
  Pencil,
  Plug,
  Slash,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function AgentGrid({
  agents,
  knowledgeBaseMap = {},
  documentSetMap = {},
  skillMap = {},
  integrationMap = {},
  deletingId,
  onEdit,
  onDelete,
  onCreateNew,
}) {
  if (agents.length === 0) {
    return (
      <div className="theme-transition cube-surface border-dashed p-10 text-center">
        <Bot className="mx-auto mb-3 h-8 w-8 text-[var(--theme-primary-05)]" />
        <h4 className="text-sm font-bold text-[var(--text-05)]">No Specialized Agents Found</h4>
        <p className="mt-1 text-xs text-[var(--text-03)]">
          Create a custom assistant with tailored instructions, Document Sets, Slash Skills, and MCP tools.
        </p>
        <button type="button" onClick={onCreateNew} className="cube-btn-primary mt-4 text-xs">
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
        const assignedSets = agent.document_set_ids || [];
        const assignedSkills = agent.skill_ids || [];
        const assignedIntegrations = agent.integration_ids || [];

        return (
          <article
            key={agent.id}
            className="theme-transition flex flex-col justify-between rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-[var(--shadow-box-01)] hover:border-[var(--border-02)]"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary-05)] text-white shadow-xs">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="truncate text-sm font-bold text-[var(--text-05)]">
                        {agent.name}
                      </h4>
                      {agent.is_featured && (
                        <Star
                          className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400"
                          title="Featured Agent"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--text-03)]">
                      {agent.is_public ? (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-2.5 w-2.5 text-emerald-400" />
                          <span>Public</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Lock className="h-2.5 w-2.5 text-amber-400" />
                          <span>Private</span>
                        </span>
                      )}
                      <span>·</span>
                      <span>
                        {assignedKbs.length + assignedSets.length > 0
                          ? `${assignedKbs.length} KB · ${assignedSets.length} Set`
                          : 'All workspace KBs'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(agent)}
                    aria-label={`Edit ${agent.name}`}
                    className="rounded-lg p-1.5 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => onDelete(agent)}
                    aria-label={`Delete ${agent.name}`}
                    className="rounded-lg p-1.5 text-[var(--text-02)] hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-03)]">
                {agent.description || agent.system_prompt}
              </p>

              {/* Context, Skills & Integration Badges */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {assignedKbs.map((kbId) => (
                  <span
                    key={kbId}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-0.5 text-[10px] font-medium text-[var(--theme-primary-04)]"
                  >
                    <BookOpen className="h-2.5 w-2.5" />
                    {knowledgeBaseMap[kbId] || 'Knowledge Base'}
                  </span>
                ))}
                {assignedSets.map((dsId) => (
                  <span
                    key={dsId}
                    className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-300"
                  >
                    <FolderKanban className="h-2.5 w-2.5" />
                    {documentSetMap[dsId] || 'Document Set'}
                  </span>
                ))}
                {assignedSkills.map((sid) => {
                  const sk = skillMap[sid];
                  return (
                    <span
                      key={sid}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300"
                    >
                      <Slash className="h-2.5 w-2.5" />
                      {sk ? `/${sk.slug}` : 'Skill'}
                    </span>
                  );
                })}
                {assignedIntegrations.map((intId) => {
                  const integ = integrationMap[intId];
                  return (
                    <span
                      key={intId}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300"
                    >
                      <Plug className="h-2.5 w-2.5" />
                      {integ ? integ.name : 'Integration'}
                    </span>
                  );
                })}
                {Array.isArray(agent.enabled_tools) &&
                  agent.enabled_tools.map((toolName) => (
                    <span
                      key={toolName}
                      className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300"
                    >
                      <Wrench className="h-2.5 w-2.5" />
                      {toolName}
                    </span>
                  ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-01)] pt-3 text-[11px]">
              <span className="text-[var(--text-03)]">
                {agent.allow_general_fallback ? 'Fallback On' : 'Strict Grounded'}
              </span>
              <Link
                to={`${ROUTES.CHAT}?agentId=${agent.id}`}
                className="inline-flex items-center gap-1 font-semibold text-[var(--theme-primary-04)] hover:opacity-80"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Start Chat</span>
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
