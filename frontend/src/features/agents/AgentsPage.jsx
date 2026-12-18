import { useMemo, useState } from 'react';
import { AlertCircle, Bot, Plus, X } from 'lucide-react';
import agentsHeroDark from '@/assets/agents-hero-dark.jpg';
import agentsHeroLight from '@/assets/agents-hero-light.jpg';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { AgentForm } from '@/features/agents/components/AgentForm';
import { AgentGrid } from '@/features/agents/components/AgentGrid';
import { SemanticSearchPanel } from '@/features/agents/components/SemanticSearchPanel';
import {
  useAgentsQuery,
  useCreateAgentMutation,
  useDeleteAgentMutation,
  useSemanticSearchMutation,
  useUpdateAgentMutation,
} from '@/hooks/useAgentQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';

export function AgentsPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);
  const [apiNotice, setApiNotice] = useState(null);

  const agentsQuery = useAgentsQuery();
  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const createMutation = useCreateAgentMutation();
  const updateMutation = useUpdateAgentMutation();
  const deleteMutation = useDeleteAgentMutation();
  const searchMutation = useSemanticSearchMutation();

  const agents = useMemo(() => agentsQuery.data?.data?.items || [], [agentsQuery.data]);
  const knowledgeBases = useMemo(
    () => knowledgeBasesQuery.data?.data?.items || [],
    [knowledgeBasesQuery.data]
  );

  const knowledgeBaseMap = useMemo(() => {
    const map = {};
    for (const kb of knowledgeBases) {
      map[kb.id] = kb.name;
    }
    return map;
  }, [knowledgeBases]);

  const handleOpenCreate = () => {
    setEditingAgent(null);
    setShowForm(true);
    setApiNotice(null);
  };

  const handleOpenEdit = (agent) => {
    setEditingAgent(agent);
    setShowForm(true);
    setApiNotice(null);
  };

  const handleFormSubmit = async (payload) => {
    try {
      if (editingAgent) {
        await updateMutation.mutateAsync({ id: editingAgent.id, payload });
        setApiNotice({ tone: 'success', text: `Updated agent "${payload.name}".` });
      } else {
        await createMutation.mutateAsync(payload);
        setApiNotice({ tone: 'success', text: `Created agent "${payload.name}".` });
      }
      setShowForm(false);
      setEditingAgent(null);
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || 'Failed to save agent configuration.',
      });
    }
  };

  const handleDeleteAgent = async (agent) => {
    try {
      await deleteMutation.mutateAsync(agent.id);
      setApiNotice({ tone: 'info', text: `Deleted agent "${agent.name}".` });
    } catch (error) {
      setApiNotice({
        tone: 'error',
        text: error.message || `Failed to delete agent "${agent.name}".`,
      });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Banner */}
      <section className="theme-transition relative overflow-hidden rounded-3xl border border-blue-200/80 bg-gradient-to-r from-[#eef5ff] via-[#e4eeff] to-[#d9e8ff] p-6 shadow-xs sm:p-8 dark:border-sky-400/20 dark:bg-gradient-to-r dark:from-[#081533] dark:via-[#0b1d45] dark:to-[#112a63]">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300">
              <Bot className="h-3.5 w-3.5" />
              Specialized Assistants &amp; Semantic Search
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              AI Agents &amp; Vector Retrieval
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-300">
              Configure domain-specific AI assistants with custom instructions and assigned
              knowledge bases, or run direct semantic similarity search.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-600 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Create AI Agent</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <div className="relative h-40 w-full max-w-xs overflow-hidden rounded-2xl border border-blue-200/70 shadow-md dark:border-sky-400/25">
              <img
                src={agentsHeroLight}
                alt="AI Agents Architecture"
                className="h-full w-full object-cover dark:hidden"
              />
              <img
                src={agentsHeroDark}
                alt="AI Agents Architecture"
                className="hidden h-full w-full object-cover dark:block"
              />
            </div>
          </div>
        </div>

        {showForm && (
          <AgentForm
            initialAgent={editingAgent}
            knowledgeBases={knowledgeBases}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onSubmit={handleFormSubmit}
            onCancel={() => {
              setShowForm(false);
              setEditingAgent(null);
            }}
          />
        )}

        {apiNotice && (
          <div
            role="status"
            className={`theme-transition mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              apiNotice.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-[#381227]/85 dark:text-rose-200'
                : apiNotice.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-blue-200 bg-blue-50 text-blue-800 dark:border-sky-400/30 dark:bg-[#0d1f47] dark:text-sky-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {apiNotice.tone === 'error' && <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>{apiNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiNotice(null)}
              aria-label="Dismiss notice"
              className="rounded-md p-1 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Agents Grid */}
      {agentsQuery.isLoading ? (
        <LoadingState message="Loading AI agents..." />
      ) : agentsQuery.isError ? (
        <ErrorState
          title="Unable to load AI agents"
          message={agentsQuery.error?.message}
          onRetry={() => agentsQuery.refetch()}
        />
      ) : (
        <AgentGrid
          agents={agents}
          knowledgeBaseMap={knowledgeBaseMap}
          deletingId={deleteMutation.isPending ? deleteMutation.variables : null}
          onEdit={handleOpenEdit}
          onDelete={handleDeleteAgent}
          onCreateNew={handleOpenCreate}
        />
      )}

      {/* Direct Semantic Search */}
      <SemanticSearchPanel
        knowledgeBases={knowledgeBases}
        isSearching={searchMutation.isPending}
        searchResults={searchMutation.data?.data || null}
        searchError={searchMutation.error?.message || null}
        onSearch={(payload) => searchMutation.mutate(payload)}
      />
    </div>
  );
}
