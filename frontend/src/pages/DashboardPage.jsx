import { Activity, Clock, RefreshCw, Server } from 'lucide-react';
import heroAiDark from '@/assets/hero-ai-dark.jpg';
import heroBrainLight from '@/assets/hero-brain-light.jpg';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useHealthQuery } from '@/hooks/useHealthQuery';
import { useAppStore } from '@/store/useAppStore';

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

export function DashboardPage() {
  const { theme } = useAppStore();
  const { data, isLoading, isError, error, refetch, isFetching, dataUpdatedAt, errorUpdatedAt } =
    useHealthQuery();

  const lastCheckedTs = dataUpdatedAt || errorUpdatedAt || Date.now();

  const heroStatusText = isLoading
    ? 'Checking Platform...'
    : isError
      ? 'Platform Offline'
      : 'Platform Online';

  const heroStatusStyles = isLoading
    ? 'border-amber-200/80 bg-amber-50/90 text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300'
    : isError
      ? 'border-rose-200/80 bg-rose-50/90 text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300'
      : 'border-emerald-200/80 bg-emerald-50/90 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300';

  const heroDotStyles = isLoading
    ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
    : isError
      ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]'
      : 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.85)]';

  return (
    <div className="space-y-6">
      {/* Overview Hero Card matching Light & Dark reference images */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/75 bg-gradient-to-br from-[#f8fbff] via-[#eef4ff] to-[#dceaff] p-6 shadow-sm sm:p-8 dark:border-sky-400/20 dark:bg-gradient-to-br dark:from-[#081329] dark:via-[#0b1b3a] dark:to-[#0f2854] dark:shadow-xl dark:shadow-black/40">
        {/* Hero Background Artwork & Smooth Left-to-Right Fade */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={heroBrainLight}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${
              theme === 'light' ? 'opacity-95' : 'opacity-0'
            }`}
          />
          <img
            src={heroAiDark}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${
              theme === 'dark' ? 'opacity-95' : 'opacity-0'
            }`}
          />

          {/* Left readability gradient veil so text stays sharp across breakpoints */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#f7faff]/95 via-[#f2f6ff]/80 to-transparent sm:via-[#f2f6ff]/55 lg:via-[#f2f6ff]/35 dark:from-[#071126]/95 dark:via-[#08152e]/80 dark:to-transparent dark:sm:via-[#08152e]/55 dark:lg:via-[#08152e]/30" />

          {/* Subtle translucent wave accents at hero bottom */}
          <svg
            viewBox="0 0 1100 220"
            className="absolute bottom-0 left-0 h-28 w-full opacity-70 transition-opacity duration-500 dark:opacity-0"
            preserveAspectRatio="none"
          >
            <path
              d="M0,175 C260,125 490,215 760,155 C910,120 1020,145 1100,110 L1100,220 L0,220 Z"
              fill="#bfdbfe"
              fillOpacity="0.28"
            />
          </svg>
          <svg
            viewBox="0 0 1100 220"
            className="absolute bottom-0 left-0 h-28 w-full opacity-0 transition-opacity duration-500 dark:opacity-80"
            preserveAspectRatio="none"
          >
            <path
              d="M0,175 C260,125 490,215 760,155 C910,120 1020,145 1100,110 L1100,220 L0,220 Z"
              fill="#1d4ed8"
              fillOpacity="0.18"
            />
          </svg>
        </div>

        {/* Top-Right Refresh Health Button */}
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex max-w-xl items-stretch gap-4">
            {/* Vertical glowing accent line */}
            <div className="w-1 shrink-0 rounded-full bg-gradient-to-b from-blue-500 via-indigo-500 to-blue-300 dark:from-sky-400 dark:via-blue-500 dark:to-sky-400/50" />

            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Enterprise AI
                <span className="block bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-sky-400 dark:via-blue-400 dark:to-indigo-400">
                  Knowledge Platform
                </span>
              </h2>
              <p className="mt-2.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Live connectivity check between React frontend, FastAPI backend, and backing
                services.
              </p>

              {/* Status Badge + Pulse Waveform */}
              <div className="mt-5 flex items-center gap-3">
                <span
                  className={`theme-transition inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold shadow-xs backdrop-blur-sm ${heroStatusStyles}`}
                >
                  <span className={`h-2 w-2 rounded-full ${heroDotStyles}`} />
                  {heroStatusText}
                </span>

                <svg
                  viewBox="0 0 48 24"
                  className="h-6 w-11 text-teal-500 dark:text-cyan-400"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 13H11L15 5L19.5 20L24 8L28 16L31 13H46"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="theme-transition inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-slate-200/90 bg-white/90 px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-md hover:border-blue-300 hover:bg-white disabled:opacity-60 dark:border-blue-400/25 dark:bg-[#0d1c40]/85 dark:text-slate-100 dark:hover:border-blue-400/50 dark:hover:bg-[#132757]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh Health
          </button>
        </div>
      </section>

      {/* Platform Foundation Status Panel */}
      <section className="theme-transition rounded-2xl border border-slate-200/85 bg-white/85 p-5 shadow-sm backdrop-blur-xl sm:p-6 dark:border-sky-400/15 dark:bg-[#09152c]/88 dark:shadow-xl dark:shadow-black/35">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {/* 3-bar ascending icon matching reference */}
            <div className="flex h-10 w-10 shrink-0 items-end justify-center gap-1 rounded-xl bg-blue-50/90 p-2.5 dark:bg-blue-500/15">
              <span className="h-2.5 w-1.5 rounded-sm bg-blue-400 dark:bg-cyan-400" />
              <span className="h-3.5 w-1.5 rounded-sm bg-blue-500 dark:bg-blue-400" />
              <span className="h-5 w-1.5 rounded-sm bg-indigo-600 dark:bg-indigo-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Platform Foundation Status
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time status of core services and APIs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-400" />
            <span>Last Checked: {formatTimestamp(lastCheckedTs)}</span>
            <span
              className={`h-2 w-2 rounded-full ${
                isError
                  ? 'bg-rose-500'
                  : isLoading || isFetching
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
            />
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
            <div className="theme-transition rounded-xl border border-slate-200/80 bg-slate-50/75 p-4 dark:border-blue-500/20 dark:bg-[#0d1c40]/75">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-blue-100/80 p-2.5 text-blue-600 dark:bg-blue-500/20 dark:text-cyan-400">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {data.data.service}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      v{data.data.version} · {data.data.environment}
                    </p>
                  </div>
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {data.message}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {Object.entries(data.data.dependencies || {}).map(([name, dep]) => (
                <div
                  key={name}
                  className="theme-transition rounded-xl border border-slate-200/80 bg-white/90 p-5 shadow-xs dark:border-blue-500/20 dark:bg-[#0d1c40]/75"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                      <Server className="h-4 w-4 text-slate-500 dark:text-blue-400" />
                      <span className="text-sm font-semibold capitalize">{name}</span>
                    </div>
                    <StatusBadge status={dep.status} />
                  </div>
                  {dep.details?.error && (
                    <p className="mt-3 break-words text-xs text-rose-600 dark:text-rose-400">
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
