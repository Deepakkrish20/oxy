import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  useAdminWorkspaceSettingsQuery,
  useTestWebSearchMutation,
  useUpdateAdminWorkspaceSettingsMutation,
} from '@/hooks/useLlmQueries';

const WEB_PROVIDERS = [
  {
    id: 'duckduckgo',
    title: 'DuckDuckGo Instant Search',
    subtitle: 'Free built-in fallback — zero API key required.',
    requiresKey: false,
    keyField: null,
    hasKeyFlag: null,
    maskedKeyField: null,
  },
  {
    id: 'tavily',
    title: 'Tavily Search API',
    subtitle: 'AI-optimized web search and clean markdown snippets.',
    requiresKey: true,
    keyField: 'tavily_api_key',
    hasKeyFlag: 'has_tavily_api_key',
    maskedKeyField: 'masked_tavily_api_key',
  },
  {
    id: 'exa',
    title: 'Exa Neural Web Search',
    subtitle: 'Semantic web search and live page content extraction.',
    requiresKey: true,
    keyField: 'exa_api_key',
    hasKeyFlag: 'has_exa_api_key',
    maskedKeyField: 'masked_exa_api_key',
  },
  {
    id: 'serper',
    title: 'Serper (Google Search JSON)',
    subtitle: 'Fast Google SERP API integration.',
    requiresKey: true,
    keyField: 'serper_api_key',
    hasKeyFlag: 'has_serper_api_key',
    maskedKeyField: 'masked_serper_api_key',
  },
  {
    id: 'brave',
    title: 'Brave Search API',
    subtitle: 'Privacy-preserving independent web index.',
    requiresKey: true,
    keyField: 'brave_api_key',
    hasKeyFlag: 'has_brave_api_key',
    maskedKeyField: 'masked_brave_api_key',
  },
];

export function WebSearchAdminPage() {
  const settingsQuery = useAdminWorkspaceSettingsQuery();
  const updateMutation = useUpdateAdminWorkspaceSettingsMutation();
  const testMutation = useTestWebSearchMutation();

  const webSettings = settingsQuery.data?.data?.web_search;

  const [enabled, setEnabled] = useState(false);
  const [activeProvider, setActiveProvider] = useState('duckduckgo');
  const [contentCrawler, setContentCrawler] = useState('built_in');
  const [allowedText, setAllowedText] = useState('');
  const [blockedText, setBlockedText] = useState('');
  const [keyDrafts, setKeyDrafts] = useState({});
  const [testStatus, setTestStatus] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!webSettings) return;
    setEnabled(Boolean(webSettings.web_search_enabled));
    setActiveProvider(
      webSettings.active_provider === 'none' ? 'duckduckgo' : webSettings.active_provider
    );
    setContentCrawler(webSettings.content_crawler || 'built_in');
    setAllowedText((webSettings.allowed_domains || []).join(', '));
    setBlockedText((webSettings.blocked_domains || []).join(', '));
  }, [webSettings]);

  const handleSave = async (event) => {
    event?.preventDefault?.();
    setSavedNotice(false);
    const parseList = (str) =>
      str
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const patch = {
      web_search_enabled: enabled,
      active_provider: enabled ? activeProvider : 'none',
      content_crawler: contentCrawler,
      allowed_domains: parseList(allowedText),
      blocked_domains: parseList(blockedText),
    };

    Object.entries(keyDrafts).forEach(([field, val]) => {
      if (val && val.trim()) {
        patch[field] = val.trim();
      }
    });

    await updateMutation.mutateAsync({ web_search: patch });
    setKeyDrafts({});
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleTest = async (providerId, keyField) => {
    setTestStatus(null);
    const res = await testMutation.mutateAsync({
      provider: providerId,
      api_key: keyField ? keyDrafts[keyField] || null : null,
    });
    setTestStatus({ providerId, ...(res?.data || {}) });
  };

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Web Search Providers
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Configure internet search engines and domain policies for Research Agents.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="cube-btn-primary text-xs"
          >
            {updateMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Save Web Search Settings</span>
          </button>
        </div>
      </div>

      {/* Master Enable Toggle Card */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-5 py-4">
        <div>
          <p className="text-xs font-semibold text-[var(--text-05)]">Enable Live Web Search</p>
          <p className="text-[11px] text-[var(--text-03)]">
            Allow web-enabled agents to retrieve live public web citations alongside internal docs.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Enable Live Web Search"
          onClick={() => setEnabled((prev) => !prev)}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            enabled ? 'bg-[var(--theme-primary-05)]' : 'bg-zinc-600 dark:bg-zinc-700'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
              enabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </section>

      {/* Provider Selection Cards */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[var(--text-05)]">Search Engines</h2>
        <div className="space-y-2.5">
          {WEB_PROVIDERS.map((prov) => {
            const isSelected = activeProvider === prov.id;
            const hasSavedKey = prov.hasKeyFlag ? Boolean(webSettings?.[prov.hasKeyFlag]) : true;
            const masked = prov.maskedKeyField ? webSettings?.[prov.maskedKeyField] : null;
            const statusForThis = testStatus?.providerId === prov.id ? testStatus : null;

            return (
              <div
                key={prov.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-[var(--theme-primary-05)] bg-[var(--background-neutral-00)]'
                    : 'border-[var(--border-01)] bg-[var(--background-neutral-00)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="radio"
                      name="web_search_provider"
                      checked={isSelected}
                      onChange={() => setActiveProvider(prov.id)}
                      className="mt-1 h-4 w-4 accent-[var(--theme-primary-05)]"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-05)]">{prov.title}</span>
                        {!prov.requiresKey && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                            Free / Zero Key
                          </span>
                        )}
                        {prov.requiresKey && hasSavedKey && (
                          <span className="rounded bg-[var(--theme-primary-01)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                            Key Saved ({masked})
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-03)]">{prov.subtitle}</p>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleTest(prov.id, prov.keyField)}
                    disabled={testMutation.isPending}
                    className="cube-btn-secondary px-3 py-1 text-[11px]"
                  >
                    {testMutation.isPending && testMutation.variables?.provider === prov.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    <span>Test</span>
                  </button>
                </div>

                {prov.requiresKey && prov.keyField && (
                  <div className="mt-3 flex items-center gap-2 pl-7">
                    <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--text-02)]" />
                    <input
                      type="password"
                      value={keyDrafts[prov.keyField] || ''}
                      onChange={(e) =>
                        setKeyDrafts((prev) => ({ ...prev, [prov.keyField]: e.target.value }))
                      }
                      placeholder={
                        hasSavedKey
                          ? 'Enter new API key to replace existing...'
                          : `Enter ${prov.title} API key...`
                      }
                      className="cube-input py-1.5 font-mono text-xs"
                    />
                  </div>
                )}

                {statusForThis && (
                  <div
                    className={`mt-2.5 ml-7 flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] ${
                      statusForThis.healthy
                        ? 'bg-emerald-950/60 text-emerald-300'
                        : 'bg-rose-950/60 text-rose-300'
                    }`}
                  >
                    {statusForThis.healthy ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{statusForThis.message}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Crawler & Domain Allowlist/Blocklist Policy */}
      <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--text-05)]">Web Page Content Crawler</p>
            <p className="text-[11px] text-[var(--text-03)]">
              Extractor used when opening full URLs cited in search results.
            </p>
          </div>
          <select
            value={contentCrawler}
            onChange={(e) => setContentCrawler(e.target.value)}
            className="cube-input w-48 py-1.5 text-xs"
          >
            <option value="built_in">Built-in Fetcher (Free)</option>
            <option value="tavily">Tavily Extract</option>
            <option value="exa">Exa Contents</option>
            <option value="firecrawl">Firecrawl</option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--text-04)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              Allowed Domains (optional CSV)
            </label>
            <input
              type="text"
              value={allowedText}
              onChange={(e) => setAllowedText(e.target.value)}
              placeholder="docs.python.org, wikipedia.org"
              className="cube-input text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Blocked Domains (CSV)
            </label>
            <input
              type="text"
              value={blockedText}
              onChange={(e) => setBlockedText(e.target.value)}
              placeholder="spam.example, social.local"
              className="cube-input text-xs"
            />
          </div>
        </div>
      </section>
    </form>
  );
}
