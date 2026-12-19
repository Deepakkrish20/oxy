import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  Clock,
  Cpu,
  Database,
  FileText,
  MessageSquare,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ROUTES } from '@/constants/routes';
import { useHealthQuery } from '@/hooks/useHealthQuery';
import { useLlmModelsQuery } from '@/hooks/useLlmQueries';

function formatTimestamp(timestamp) {
  if (!timestamp) return 'Just now';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(timestamp))
    .replace(',', '');
}

const SAMPLE_QUESTIONS = [
  'Summarize HR remote work & expense policies',
  'Compare our Q4 project deliverables across docs',
  'Show troubleshooting steps from engineering runbooks',
];

export function DashboardPage() {
  const navigate = useNavigate();
  const [heroPrompt, setHeroPrompt] = useState('');
  const { data, isLoading, isError, error, refetch, isFetching, dataUpdatedAt, errorUpdatedAt } =
    useHealthQuery();
  const modelsQuery = useLlmModelsQuery();

  const lastCheckedTs = dataUpdatedAt || errorUpdatedAt || Date.now();
  const modelCatalog = modelsQuery.data?.data;
  const activeModelsCount = modelCatalog?.models?.length ?? 0;

  const handleLaunchChat = (promptText) => {
    const query = (promptText ?? heroPrompt).trim();
    if (query) {
      navigate(`${ROUTES.CHAT}?prompt=${encodeURIComponent(query)}`);
    } else {
      navigate(ROUTES.CHAT);
    }
  };

  const heroStatusText = isLoading
    ? 'Checking Platform...'
    : isError
      ? 'Platform Offline'
      : 'All Services Operational';

  const heroDotStyles = isLoading
    ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
    : isError
      ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]'
      : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.85)]';

  return (
    <div className="space-y-6 pb-8">
      {/* CUBE Editorial Split Command Hero */}
      <section className="theme-transition onyx-surface bg-dot-grid relative overflow-hidden p-6 sm:p-9">
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          {/* Left Hero Copy + Interactive Prompt Dock */}
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-1 text-xs font-semibold text-[var(--text-04)]">
                <span className={`h-2 w-2 rounded-full ${heroDotStyles}`} />
                {heroStatusText}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-01)] bg-[var(--theme-primary-00)] px-3 py-1 text-xs font-semibold text-[var(--theme-primary-05)]">
                <Sparkles className="h-3 w-3" />
                CUBE Enterprise Platform
              </span>
            </div>

            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[var(--text-05)] sm:text-4xl">
                Enterprise Knowledge,
                <span className="block text-[var(--theme-primary-05)]">
                  Unified &amp; Grounded.
                </span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-03)]">
                Search private corporate documents, orchestrate specialized AI agents, and stream
                verified answers with inline citations across local Ollama and cloud LLM providers.
              </p>
            </div>

            {/* Interactive Prompt Bar */}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                handleLaunchChat();
              }}
              className="theme-transition flex items-center gap-2 rounded-2xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-1.5 focus-within:border-[var(--theme-primary-05)]"
            >
              <Search className="ml-2.5 h-4 w-4 shrink-0 text-[var(--text-02)]" />
              <input
                type="text"
                value={heroPrompt}
                onChange={(event) => setHeroPrompt(event.target.value)}
                placeholder="Ask CUBE anything about your company workspace..."
                aria-label="Ask CUBE anything"
                className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:outline-none"
              />
              <button type="submit" className="onyx-btn-primary shrink-0 px-4 py-2">
                <span>Ask AI</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Quick Starter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {SAMPLE_QUESTIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handleLaunchChat(sample)}
                  className="theme-transition inline-flex items-center gap-1.5 rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-1 text-[11px] font-medium text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
                >
                  <MessageSquare className="h-3 w-3 text-[var(--theme-primary-05)]" />
                  <span>{sample}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Right Live Workspace Interactive Preview Card */}
          <div className="lg:col-span-5">
            <div className="theme-transition rounded-2xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--border-01)] pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--theme-primary-05)]" />
                  <span className="text-xs font-semibold text-[var(--text-05)]">
                    Workspace Snapshot
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[var(--text-03)]">
                  {modelCatalog?.default_provider || 'local'} ·{' '}
                  {modelCatalog?.default_model || 'ready'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to={ROUTES.CHAT}
                  className="theme-transition group rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-3 hover:border-[var(--border-02)]"
                >
                  <MessageSquare className="h-4 w-4 text-[var(--theme-primary-05)]" />
                  <p className="mt-2 text-xs font-semibold text-[var(--text-05)]">AI Chat</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-03)]">Streaming + Citations</p>
                </Link>

                <Link
                  to={ROUTES.DOCUMENTS}
                  className="theme-transition group rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-3 hover:border-[var(--border-02)]"
                >
                  <FileText className="h-4 w-4 text-emerald-500" />
                  <p className="mt-2 text-xs font-semibold text-[var(--text-05)]">Documents</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-03)]">PDF, Word, PPT, CSV</p>
                </Link>

                <Link
                  to={ROUTES.KNOWLEDGE_BASE}
                  className="theme-transition group rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-3 hover:border-[var(--border-02)]"
                >
                  <Database className="h-4 w-4 text-indigo-400" />
                  <p className="mt-2 text-xs font-semibold text-[var(--text-05)]">Connectors</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-03)]">
                    Drive, Notion, Slack, Web
                  </p>
                </Link>

                <Link
                  to={ROUTES.AGENTS}
                  className="theme-transition group rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-3 hover:border-[var(--border-02)]"
                >
                  <Bot className="h-4 w-4 text-amber-500" />
                  <p className="mt-2 text-xs font-semibold text-[var(--text-05)]">AI Agents</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-03)]">
                    {activeModelsCount} models available
                  </p>
                </Link>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-04)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
                  Tenant-Isolated Vector Store
                </span>
                <span className="font-mono text-[10px] font-semibold text-emerald-500">
                  pgvector ON
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Infrastructure & Services Panel */}
      <section className="theme-transition onyx-surface p-5 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)]">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-05)]">
                Platform Runtime &amp; Dependencies
              </h2>
              <p className="text-xs text-[var(--text-03)]">
                Real-time health telemetry for database, vector search, object storage, and LLMs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              <span>Checked: {formatTimestamp(lastCheckedTs)}</span>
            </div>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="onyx-btn-secondary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {isLoading && <LoadingState message="Checking backend API and dependencies..." />}

        {isError && (
          <ErrorState
            title="Backend API Unreachable"
            message={error?.message || 'Network Error – Unable to connect to the backend service.'}
            onRetry={refetch}
          />
        )}

        {data && (
          <div className="space-y-4">
            <div className="theme-transition onyx-subsurface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[var(--theme-primary-01)] p-2.5 text-[var(--theme-primary-05)]">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-05)]">
                      {data.data.service}
                    </h3>
                    <p className="text-xs text-[var(--text-03)]">
                      v{data.data.version} · {data.data.environment}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {data.message}
                </span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {Object.entries(data.data.dependencies || {}).map(([name, dep]) => (
                <div
                  key={name}
                  className="theme-transition rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[var(--text-05)]">
                      <Server className="h-4 w-4 text-[var(--theme-primary-05)]" />
                      <span className="text-sm font-semibold capitalize">{name}</span>
                    </div>
                    <StatusBadge status={dep.status} />
                  </div>
                  {dep.details?.dialect && (
                    <p className="mt-2.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Engine: {dep.details.dialect}{' '}
                      {dep.details.pgvector_enabled ? '· pgvector active' : ''}
                    </p>
                  )}
                  {dep.details?.bucket && (
                    <p className="mt-2.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      Bucket: {dep.details.bucket}
                    </p>
                  )}
                  {dep.details?.error && (
                    <p className="mt-2.5 break-words text-xs text-rose-600 dark:text-rose-400">
                      {dep.details.error}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
