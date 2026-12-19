import { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Plug,
  Plus,
  Slash,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';

function toggleInList(list, item) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function AgentForm({
  initialAgent = null,
  knowledgeBases = [],
  documentSets = [],
  availableTools = [],
  availableSkills = [],
  availableIntegrations = [],
  isSubmitting,
  onSubmit,
  onCancel,
}) {
  const [name, setName] = useState(initialAgent?.name || '');
  const [description, setDescription] = useState(initialAgent?.description || '');
  const [systemPrompt, setSystemPrompt] = useState(initialAgent?.system_prompt || '');
  const [selectedKbIds, setSelectedKbIds] = useState(initialAgent?.knowledge_base_ids || []);
  const [selectedDocSetIds, setSelectedDocSetIds] = useState(initialAgent?.document_set_ids || []);
  const [selectedTools, setSelectedTools] = useState(initialAgent?.enabled_tools || []);
  const [selectedSkillIds, setSelectedSkillIds] = useState(initialAgent?.skill_ids || []);
  const [selectedIntegrationIds, setSelectedIntegrationIds] = useState(
    initialAgent?.integration_ids || []
  );
  const [starterPrompts, setStarterPrompts] = useState(initialAgent?.starter_prompts || []);
  const [newStarter, setNewStarter] = useState('');
  const [isFeatured, setIsFeatured] = useState(Boolean(initialAgent?.is_featured));
  const [isPublic, setIsPublic] = useState(initialAgent?.is_public ?? true);
  const [allowGeneralFallback, setAllowGeneralFallback] = useState(
    Boolean(initialAgent?.allow_general_fallback)
  );

  useEffect(() => {
    setName(initialAgent?.name || '');
    setDescription(initialAgent?.description || '');
    setSystemPrompt(initialAgent?.system_prompt || '');
    setSelectedKbIds(initialAgent?.knowledge_base_ids || []);
    setSelectedDocSetIds(initialAgent?.document_set_ids || []);
    setSelectedTools(initialAgent?.enabled_tools || []);
    setSelectedSkillIds(initialAgent?.skill_ids || []);
    setSelectedIntegrationIds(initialAgent?.integration_ids || []);
    setStarterPrompts(initialAgent?.starter_prompts || []);
    setIsFeatured(Boolean(initialAgent?.is_featured));
    setIsPublic(initialAgent?.is_public ?? true);
    setAllowGeneralFallback(Boolean(initialAgent?.allow_general_fallback));
  }, [initialAgent]);

  const addStarterPrompt = () => {
    const clean = newStarter.trim();
    if (!clean || starterPrompts.length >= 6) return;
    setStarterPrompts((prev) => [...prev, clean]);
    setNewStarter('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name.trim() || !systemPrompt.trim()) return;
    onSubmit({
      name: name.trim(),
      description: description.trim() || null,
      system_prompt: systemPrompt.trim(),
      knowledge_base_ids: selectedKbIds,
      document_set_ids: selectedDocSetIds,
      enabled_tools: selectedTools,
      skill_ids: selectedSkillIds,
      integration_ids: selectedIntegrationIds,
      starter_prompts: starterPrompts,
      is_featured: isFeatured,
      is_public: isPublic,
      allow_general_fallback: allowGeneralFallback,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="theme-transition mt-5 space-y-4 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-[var(--shadow-box-01)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-01)] pb-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[var(--theme-primary-04)]" />
          <h5 className="text-sm font-bold text-[var(--text-05)]">
            {initialAgent ? `Edit "${initialAgent.name}"` : 'Configure Specialized Agent'}
          </h5>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close form"
          className="rounded-lg p-1 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">Name</label>
          <input
            type="text"
            required
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Incident Commander Copilot"
            className="cube-input text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
            Description
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What tasks does this specialized agent solve?"
            className="cube-input text-xs"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
          System Instructions
        </label>
        <textarea
          rows={4}
          required
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          placeholder="Define persona behavior, formatting standards, citation rules, and guardrails..."
          className="cube-input text-xs"
        />
      </div>

      {/* Knowledge Bases & Document Sets */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-[var(--text-04)]">
            Knowledge Bases ({selectedKbIds.length} selected)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {knowledgeBases.map((kb) => {
              const active = selectedKbIds.includes(kb.id);
              return (
                <button
                  key={kb.id}
                  type="button"
                  onClick={() => setSelectedKbIds((prev) => toggleInList(prev, kb.id))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  {active && <CheckCircle2 className="h-3 w-3" />}
                  <span>{kb.name}</span>
                </button>
              );
            })}
            {knowledgeBases.length === 0 && (
              <span className="text-[11px] text-[var(--text-02)]">No Knowledge Bases yet.</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-04)]">
            <FolderKanban className="h-3.5 w-3.5 text-sky-400" />
            <span>Document Sets ({selectedDocSetIds.length} selected)</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {documentSets.map((ds) => {
              const active = selectedDocSetIds.includes(ds.id);
              return (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => setSelectedDocSetIds((prev) => toggleInList(prev, ds.id))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  {active && <CheckCircle2 className="h-3 w-3" />}
                  <span>{ds.name}</span>
                </button>
              );
            })}
            {documentSets.length === 0 && (
              <span className="text-[11px] text-[var(--text-02)]">No Document Sets yet.</span>
            )}
          </div>
        </div>
      </div>

      {/* Slash Skills, Action Integrations & Built-in Tools */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-04)]">
            <Slash className="h-3.5 w-3.5 text-amber-400" />
            <span>Attached Slash Skills ({selectedSkillIds.length})</span>
          </span>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {availableSkills.map((sk) => {
              const active = selectedSkillIds.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  title={sk.description}
                  onClick={() => setSelectedSkillIds((prev) => toggleInList(prev, sk.id))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  <span>/{sk.slug}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-04)]">
            <Plug className="h-3.5 w-3.5 text-emerald-400" />
            <span>MCP &amp; OpenAPI Integrations ({selectedIntegrationIds.length})</span>
          </span>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {availableIntegrations.map((integ) => {
              const active = selectedIntegrationIds.includes(integ.id);
              return (
                <button
                  key={integ.id}
                  type="button"
                  title={integ.description || integ.endpoint_url}
                  onClick={() =>
                    setSelectedIntegrationIds((prev) => toggleInList(prev, integ.id))
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  <span className="uppercase opacity-70">{integ.kind}</span>
                  <span>{integ.name}</span>
                </button>
              );
            })}
            {availableIntegrations.length === 0 && (
              <span className="text-[11px] text-[var(--text-02)]">
                No integrations configured yet.
              </span>
            )}
          </div>
        </div>
      </div>

      {availableTools.length > 0 && (
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-04)]">
            <Wrench className="h-3.5 w-3.5 text-cyan-400" />
            <span>Built-in Agent Tools</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {availableTools.map((tool) => {
              const active = selectedTools.includes(tool.name);
              return (
                <button
                  key={tool.name}
                  type="button"
                  title={tool.description}
                  onClick={() => setSelectedTools((prev) => toggleInList(prev, tool.name))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  {active && <CheckCircle2 className="h-3 w-3" />}
                  <span>{tool.display_name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Starter Prompts */}
      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-04)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
          <span>Starter Prompts ({starterPrompts.length}/6)</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={newStarter}
            onChange={(e) => setNewStarter(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addStarterPrompt();
              }
            }}
            placeholder="e.g. Summarize this quarter's security alerts"
            className="cube-input flex-1 text-xs"
          />
          <button
            type="button"
            onClick={addStarterPrompt}
            className="cube-btn-secondary px-3 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </div>
        {starterPrompts.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {starterPrompts.map((prompt, idx) => (
              <span
                key={`${prompt}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1 text-[11px] text-[var(--text-04)]"
              >
                <span className="max-w-60 truncate">{prompt}</span>
                <button
                  type="button"
                  onClick={() =>
                    setStarterPrompts((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove starter prompt"
                  className="text-[var(--text-02)] hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Visibility & Options Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-01)] pt-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-04)]">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={allowGeneralFallback}
              onChange={(e) => setAllowGeneralFallback(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--theme-primary-05)]"
            />
            <span>General AI fallback</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--theme-primary-05)]"
            />
            <span>Public to workspace</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--theme-primary-05)]"
            />
            <span>Pin as Featured</span>
          </label>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="cube-btn-secondary text-xs">
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !name.trim() || !systemPrompt.trim()}
            className="cube-btn-primary text-xs"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{initialAgent ? 'Save Agent' : 'Create Agent'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
