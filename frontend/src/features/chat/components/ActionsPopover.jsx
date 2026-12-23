import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Globe,
  Image as ImageIcon,
  Search,
  Settings,
  SlidersHorizontal,
  Terminal,
  Workflow,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function ActionsPopover({
  disabled = false,
  knowledgeBases = [],
  selectedKbIds = [],
  onChangeSelectedKbs,
  internalSearchEnabled = true,
  onToggleInternalSearch,
  webSearchEnabled = false,
  onToggleWebSearch,
  codeInterpreterEnabled = false,
  onToggleCodeInterpreter,
  imageGenConfigured = false,
  imageGenEnabled = false,
  onToggleImageGen,
  integrations = [],
  selectedIntegrationIds = [],
  onToggleIntegration,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [submenu, setSubmenu] = useState(null); // null | 'internal-search'
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setSubmenu(null);
      return;
    }
    const timer = requestAnimationFrame(() => searchRef.current?.focus());
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      cancelAnimationFrame(timer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const term = search.trim().toLowerCase();
  const activeCount =
    (webSearchEnabled ? 1 : 0) +
    (codeInterpreterEnabled ? 1 : 0) +
    (imageGenEnabled ? 1 : 0) +
    selectedIntegrationIds.length +
    (!internalSearchEnabled ? 1 : 0);

  const builtInMatches = useMemo(
    () => ({
      internal: 'internal search knowledge base'.includes(term),
      image: 'image generation'.includes(term),
      web: 'web search internet'.includes(term),
      code: 'code interpreter python sandbox'.includes(term),
    }),
    [term]
  );

  const matchingIntegrations = useMemo(
    () =>
      integrations.filter((item) => {
        if (item.is_enabled === false) return false;
        if (!term) return true;
        return (
          item.name?.toLowerCase().includes(term) ||
          item.description?.toLowerCase().includes(term) ||
          item.kind?.toLowerCase().includes(term)
        );
      }),
    [integrations, term]
  );

  const toggleKb = (kbId) => {
    if (!onChangeSelectedKbs) return;
    if (selectedKbIds.includes(kbId)) {
      onChangeSelectedKbs(selectedKbIds.filter((x) => x !== kbId));
    } else {
      onChangeSelectedKbs([...selectedKbIds, kbId]);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        title="Search actions, Web Search, Code Interpreter, Image Generation, and Integrations"
        aria-label="Open actions menu"
        aria-expanded={open}
        className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors disabled:opacity-45 ${
          open || activeCount > 0
            ? 'bg-[var(--background-tint-02)] text-[var(--text-05)]'
            : 'text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        {activeCount > 0 && (
          <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--theme-primary-05)] px-1 text-[10px] font-bold text-white">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Chat actions"
          className="absolute bottom-full left-0 z-40 mb-2 w-64 overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] p-1.5 shadow-[var(--shadow-box-02)]"
        >
          {submenu === 'internal-search' ? (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSubmenu(null)}
                className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--text-04)] hover:bg-[var(--background-tint-01)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Internal Search</span>
              </button>

              <div className="border-t border-[var(--border-01)] pt-1">
                <button
                  type="button"
                  onClick={() => onToggleInternalSearch?.(!internalSearchEnabled)}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-05)] hover:bg-[var(--background-tint-01)]"
                >
                  <span>Search Knowledge Bases</span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      internalSearchEnabled
                        ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)] text-white'
                        : 'border-[var(--border-02)]'
                    }`}
                  >
                    {internalSearchEnabled && <Check className="h-3 w-3" />}
                  </span>
                </button>
              </div>

              {internalSearchEnabled && knowledgeBases.length > 0 && (
                <div className="max-h-44 space-y-0.5 overflow-y-auto border-t border-[var(--border-01)] pt-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[var(--text-02)] uppercase">
                    Filter Knowledge Bases
                  </div>
                  {knowledgeBases.map((kb) => {
                    const picked = selectedKbIds.includes(kb.id);
                    return (
                      <button
                        key={kb.id}
                        type="button"
                        onClick={() => toggleKb(kb.id)}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs text-[var(--text-04)] hover:bg-[var(--background-tint-01)] hover:text-[var(--text-05)]"
                      >
                        <span className="truncate">{kb.name}</span>
                        {picked && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-05)]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-0.5">
              {/* Search actions... */}
              <div className="relative px-1 pb-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-02)]" />
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search actions..."
                  className="h-8 w-full rounded-xl bg-[var(--background-tint-01)] pr-2.5 pl-8 text-xs text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:outline-none"
                />
              </div>

              {/* Internal Search > */}
              {builtInMatches.internal && (
                <button
                  type="button"
                  onClick={() => setSubmenu('internal-search')}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-05)] hover:bg-[var(--background-tint-01)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Search className="h-3.5 w-3.5 text-[var(--text-03)]" />
                    <span>Internal Search</span>
                  </span>
                  <span className="flex items-center gap-1">
                    {internalSearchEnabled && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    )}
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--text-03)]" />
                  </span>
                </button>
              )}

              {/* Image Generation + Admin Gear */}
              {builtInMatches.image && (
                <div className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-[var(--background-tint-01)]">
                  <button
                    type="button"
                    disabled={!imageGenConfigured}
                    title={
                      imageGenConfigured
                        ? 'Toggle Image Generation for this prompt'
                        : 'Configure an Image Generation provider in Admin Settings'
                    }
                    onClick={() => {
                      if (!imageGenConfigured) return;
                      onToggleImageGen?.(!imageGenEnabled);
                      setOpen(false);
                    }}
                    className={`flex flex-1 items-center gap-2.5 text-left text-xs font-medium ${
                      imageGenConfigured
                        ? 'text-[var(--text-05)]'
                        : 'cursor-not-allowed text-[var(--text-02)] opacity-60'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Image Generation</span>
                    {imageGenEnabled && imageGenConfigured && (
                      <Check className="ml-auto mr-1 h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                    )}
                  </button>
                  <Link
                    to={ROUTES.ADMIN_IMAGE_GENERATION}
                    onClick={() => setOpen(false)}
                    title="Configure Image Generation in Admin"
                    className="rounded-lg p-1 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

              {/* Web Search */}
              {builtInMatches.web && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleWebSearch?.(!webSearchEnabled);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-05)] hover:bg-[var(--background-tint-01)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="h-3.5 w-3.5 text-[var(--text-03)]" />
                    <span>Web Search</span>
                  </span>
                  {webSearchEnabled && (
                    <Check className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                  )}
                </button>
              )}

              {/* Code Interpreter */}
              {builtInMatches.code && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleCodeInterpreter?.(!codeInterpreterEnabled);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-05)] hover:bg-[var(--background-tint-01)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Terminal className="h-3.5 w-3.5 text-[var(--text-03)]" />
                    <span>Code Interpreter</span>
                  </span>
                  {codeInterpreterEnabled && (
                    <Check className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                  )}
                </button>
              )}

              {/* Connected External App / MCP Integrations (e.g. Salesforce CRM, OpenAPI, MCP) */}
              {matchingIntegrations.map((integration) => {
                const picked = selectedIntegrationIds.includes(integration.id);
                return (
                  <button
                    key={integration.id}
                    type="button"
                    onClick={() => {
                      onToggleIntegration?.(integration.id);
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--text-05)] hover:bg-[var(--background-tint-01)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Cpu className="h-3.5 w-3.5 shrink-0 text-[var(--text-03)]" />
                      <span className="truncate">{integration.name}</span>
                    </span>
                    {picked && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-05)]" />
                    )}
                  </button>
                );
              })}

              {/* Divider + More Actions */}
              <div className="my-1 border-t border-[var(--border-01)] pt-1">
                <Link
                  to={ROUTES.CUSTOMIZE_INTEGRATIONS}
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-01)] hover:text-[var(--text-05)]"
                >
                  <Workflow className="h-3.5 w-3.5 text-[var(--text-03)]" />
                  <span>More Actions</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
