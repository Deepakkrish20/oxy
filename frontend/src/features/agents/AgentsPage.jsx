import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Bot, Plug, Plus, Search, Slash, X } from 'lucide-react';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ROUTES } from '@/constants/routes';
import { AgentForm } from '@/features/agents/components/AgentForm';
import { AgentGrid } from '@/features/agents/components/AgentGrid';
import { SemanticSearchPanel } from '@/features/agents/components/SemanticSearchPanel';
import {
  useAgentToolsQuery,
  useAgentsQuery,
  useCreateAgentMutation,
  useDeleteAgentMutation,
  useSemanticSearchMutation,
  useUpdateAgentMutation,
} from '@/hooks/useAgentQueries';
import { useIntegrationsQuery, useSkillsQuery } from '@/hooks/useCustomizeQueries';
import { useDocumentSetsQuery } from '@/hooks/useDocumentAdminQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';

const CATALOG_TABS = [
  { id: 'all', label: 'All Agents' },
  { id: 'featured', label: 'Featured' },
];

export function AgentsPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [apiNotice, setApiNotice] = useState(null);

  const agentsQuery = useAgentsQuery();
  const agentToolsQuery = useAgentToolsQuery();
  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const docSetsQuery = useDocumentSetsQuery();
  const skillsQuery = useSkillsQuery();
  const integrationsQuery = useIntegrationsQuery();

  const createMutation = useCreateAgentMutation();
  const updateMutation = useUpdateAgentMutation();
  const deleteMutation = useDeleteAgentMutation();
  const searchMutation = useSemanticSearchMutation();

  const agents = useMemo(() => agentsQuery.data?.data?.items || [], [agentsQuery.data]);
  const availableTools = useMemo(() => agentToolsQuery.data?.data || [], [agentToolsQuery.data]);
  const knowledgeBases = useMemo(
    () => knowledgeBasesQuery.data?.data?.items || [],
    [knowledgeBasesQuery.data]
  );
  const documentSets = useMemo(
    () => docSetsQuery.data?.data?.items || [],
    [docSetsQuery.data]
  );
  const availableSkills = useMemo(() => skillsQuery.data?.data || [], [skillsQuery.data]);
  const availableIntegrations = useMemo(
    () => (integrationsQuery.data?.data || []).filter((i) => i.is_enabled),
    [integrationsQuery.data]
  );

  const knowledgeBaseMap = useMemo(() => {
    const map = {};
    knowledgeBases.forEach((kb) => {
      map[kb.id] = kb.name;
    });
    return map;
  }, [knowledgeBases]);

  const documentSetMap = useMemo(() => {
    const map = {};
    documentSets.forEach((ds) => {
      map[ds.id] = ds.name;
    });
    return map;
  }, [documentSets]);

  const skillMap = useMemo(() => {
    const map = {};
    availableSkills.forEach((sk) => {
      map[sk.id] = sk;
    });
    return map;
  }, [availableSkills]);

  const integrationMap = useMemo(() => {
    const map = {};
    availableIntegrations.forEach((item) => {
      map[item.id] = item;
    });
    return map;
  }, [availableIntegrations]);

  const filteredAgents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return agents.filter((agent) => {
      if (activeTab === 'featured' && !agent.is_featured) return false;
      if (!q) return true;
      return (
        agent.name.toLowerCase().includes(q) ||
        (agent.description || '').toLowerCase().includes(q) ||
        (agent.system_prompt || '').toLowerCase().includes(q)
      );
    });
  }, [agents, searchTerm, activeTab]);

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
        text: error?.response?.data?.message || error?.message || 'Failed to save agent.',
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
        text: error?.message || `Failed to delete agent "${agent.name}".`,
      });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Studio Header matching Onyx AgentsCatalogPage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Explore Agents
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Build specialized copilots bound to Knowledge Bases, Document Sets, Slash Skills, and MCP tools.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to={ROUTES.CUSTOMIZE_SKILLS} className="cube-btn-secondary text-xs">
            <Slash className="h-3.5 w-3.5 text-amber-400" />
            <span>Skills</span>
          </Link>
          <Link to={ROUTES.CUSTOMIZE_INTEGRATIONS} className="cube-btn-secondary text-xs">
            <Plug className="h-3.5 w-3.5 text-emerald-400" />
            <span>Integrations</span>
          </Link>
          <button type="button" onClick={handleOpenCreate} className="cube-btn-primary text-xs">
            <Plus className="h-3.5 w-3.5" />
            <span>New Agent</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-64 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search agents by name, instruction, or specialty..."
            aria-label="Search AI agents"
            className="cube-input py-2 !pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {CATALOG_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                  : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <AgentForm
          initialAgent={editingAgent}
          knowledgeBases={knowledgeBases}
          documentSets={documentSets}
          availableTools={availableTools}
          availableSkills={availableSkills}
          availableIntegrations={availableIntegrations}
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
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
            apiNotice.tone === 'error'
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
              : apiNotice.tone === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-04)]'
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
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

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
          agents={filteredAgents}
          knowledgeBaseMap={knowledgeBaseMap}
          documentSetMap={documentSetMap}
          skillMap={skillMap}
          integrationMap={integrationMap}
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
