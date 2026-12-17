import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  Check,
  Database,
  Link2,
  Loader2,
  PlayCircle,
  Plus,
  X,
  Zap,
} from 'lucide-react';
import kbBookDark from '@/assets/kb-book-dark.jpg';
import kbBookLight from '@/assets/kb-book-light.jpg';
import kbHeroDark from '@/assets/kb-hero-dark.jpg';
import kbHeroLight from '@/assets/kb-hero-light.jpg';
import { apiClient } from '@/services/apiClient';
import { useAppStore } from '@/store/useAppStore';

export function KnowledgeBasePage() {
  const { theme } = useAppStore();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showLearnMore, setShowLearnMore] = useState(false);
  const [kbName, setKbName] = useState('');
  const [kbDescription, setKbDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiNotice, setApiNotice] = useState(null);

  const handleViewAll = async () => {
    setApiNotice({ tone: 'info', text: 'Fetching /api/v1/knowledge-bases...' });
    try {
      const response = await apiClient.get('/knowledge-bases');
      const count = response?.data?.total ?? response?.data?.items?.length ?? 0;
      setApiNotice({
        tone: 'success',
        text: `Loaded ${count} knowledge base(s) from backend.`,
      });
    } catch (err) {
      setApiNotice({
        tone: 'error',
        text:
          err?.message || 'Knowledge base listing endpoint is not yet implemented or unreachable.',
      });
    }
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    const trimmedName = kbName.trim();
    if (!trimmedName || isSubmitting) return;

    setIsSubmitting(true);
    setApiNotice(null);

    try {
      await apiClient.post('/knowledge-bases', {
        name: trimmedName,
        description: kbDescription.trim() || undefined,
      });
      setApiNotice({
        tone: 'success',
        text: `Knowledge base "${trimmedName}" created successfully.`,
      });
      setKbName('');
      setKbDescription('');
      setShowCreateForm(false);
    } catch (err) {
      setApiNotice({
        tone: 'error',
        text:
          err?.message || 'Knowledge base creation endpoint is not yet implemented or unreachable.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Knowledge Bases & Connectors Hero Banner */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/75 bg-gradient-to-br from-[#f8fbff] via-[#eef4ff] to-[#dceaff] p-5 shadow-sm sm:p-7 dark:border-sky-400/20 dark:bg-gradient-to-br dark:from-[#07122a] dark:via-[#0a1a3d] dark:to-[#0f2759] dark:shadow-xl dark:shadow-black/35">
        {/* Background Hero Visuals */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={kbHeroLight}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${
              theme === 'light' ? 'opacity-95' : 'opacity-0'
            }`}
          />
          <img
            src={kbHeroDark}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${
              theme === 'dark' ? 'opacity-95' : 'opacity-0'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#f7faff]/95 via-[#f2f6ff]/80 to-transparent sm:via-[#f2f6ff]/55 lg:via-[#f2f6ff]/35 dark:from-[#071126]/95 dark:via-[#08152e]/80 dark:to-transparent dark:sm:via-[#08152e]/55 dark:lg:via-[#08152e]/30" />
        </div>

        {/* Top-Right Owner Pill */}
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/30">
              <Database className="h-6 w-6" />
            </div>
            <div className="max-w-xl">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                Knowledge Bases &amp; Connectors
              </h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                Manage tenant-isolated knowledge bases, pgvector collections, and external data
                connectors.
              </p>

              {/* Foundation Shell Ready + Feature Path Badges */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Foundation Shell Ready
                </span>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <code className="rounded-md border border-slate-200/80 bg-white/85 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700 dark:border-sky-400/20 dark:bg-[#0d1f47]/80 dark:text-slate-200">
                  src/features/
                </code>
              </div>
            </div>
          </div>

          <div className="theme-transition inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-blue-200/85 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-md dark:border-sky-400/25 dark:bg-[#0c1d44]/85 dark:text-slate-200">
            <span>Module Owner: Member 2 (UI) + Member 3 (Connectors)</span>
          </div>
        </div>
      </section>

      {/* 3 Statistics Summary Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Knowledge Bases */}
        <div className="theme-transition flex items-center justify-between rounded-2xl border border-blue-200/75 bg-white/90 p-4 shadow-xs backdrop-blur-xl sm:p-5 dark:border-sky-400/20 dark:bg-[#081533]/88 dark:shadow-lg dark:shadow-black/30">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-sky-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">3</p>
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                Knowledge Bases
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:border-sky-400/25 dark:bg-blue-500/15 dark:text-sky-300">
            <ArrowUp className="h-3 w-3" />
            12%
          </span>
        </div>

        {/* Card 2: Connectors */}
        <div className="theme-transition flex items-center justify-between rounded-2xl border border-emerald-200/75 bg-gradient-to-br from-white/95 to-emerald-50/60 p-4 shadow-xs backdrop-blur-xl sm:p-5 dark:border-emerald-400/20 dark:bg-gradient-to-br dark:from-[#071a29]/90 dark:to-[#0a2733]/85 dark:shadow-lg dark:shadow-black/30">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">5</p>
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                Connectors
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300">
            <ArrowUp className="h-3 w-3" />
            8%
          </span>
        </div>

        {/* Card 3: System Health */}
        <div className="theme-transition flex items-center justify-between rounded-2xl border border-indigo-200/75 bg-gradient-to-br from-white/95 to-indigo-50/60 p-4 shadow-xs backdrop-blur-xl sm:p-5 dark:border-indigo-400/20 dark:bg-gradient-to-br dark:from-[#091533]/90 dark:to-[#101c45]/85 dark:shadow-lg dark:shadow-black/30">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/25">
              <Check className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">
                98.5%
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                System Health
              </p>
            </div>
          </div>

          {/* Mini Sparkline Trend SVG */}
          <svg
            viewBox="0 0 96 40"
            className="h-10 w-24 shrink-0 text-blue-600 dark:text-sky-400"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 34 C 18 32, 22 22, 36 22 C 48 22, 54 12, 66 15 C 76 18, 82 8, 90 6"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="90" cy="6" r="3" fill="currentColor" />
          </svg>
        </div>
      </section>

      {/* Bottom Quick Actions Card */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-slate-200/85 bg-white/90 p-5 shadow-sm backdrop-blur-xl sm:p-6 dark:border-sky-400/20 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
        {/* Card Header */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Zap className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            <h3 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              Quick Actions
            </h3>
          </div>

          <button
            type="button"
            onClick={handleViewAll}
            className="theme-transition inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/70 dark:border-sky-400/25 dark:bg-[#0d1f47]/85 dark:text-slate-200 dark:hover:border-sky-400/50 dark:hover:bg-[#13295c]"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Main Split Content */}
        <div className="grid grid-cols-1 items-center gap-6 py-2 lg:grid-cols-12">
          {/* Left Open Book + Neural Brain Illustration */}
          <div className="flex justify-center lg:col-span-5">
            <div className="animate-float-slow relative h-52 w-68 sm:h-56 sm:w-76">
              <img
                src={kbBookLight}
                alt="Knowledge Base Book and Neural Illustration"
                className={`absolute inset-0 h-full w-full object-contain mix-blend-multiply transition-opacity duration-500 ${
                  theme === 'light' ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <img
                src={kbBookDark}
                alt="Knowledge Base Book and Neural Illustration"
                className={`absolute inset-0 h-full w-full object-contain mix-blend-screen transition-opacity duration-500 ${
                  theme === 'dark' ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </div>
          </div>

          {/* Right CTA Block */}
          <div className="text-center lg:col-span-7 lg:text-left">
            <h4 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Your Knowledge Base is Ready!
            </h4>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 lg:mx-0 mx-auto dark:text-slate-300">
              Start managing your knowledge bases, add connectors, and explore the power of
              Enterprise AI.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm((prev) => !prev);
                  setApiNotice(null);
                }}
                className="theme-transition inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-600 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Create Knowledge Base</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLearnMore((prev) => !prev)}
                className="theme-transition inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 sm:text-sm dark:border-sky-400/25 dark:bg-[#0d1f47]/80 dark:text-slate-200 dark:hover:bg-[#13295c]"
              >
                <PlayCircle className="h-4 w-4 text-slate-500 dark:text-sky-400" />
                <span>Learn More</span>
              </button>
            </div>
          </div>
        </div>

        {/* Optional Create Knowledge Base Form wired to real POST /api/v1/knowledge-bases */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateSubmit}
            className="theme-transition mt-5 rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 dark:border-sky-400/25 dark:bg-[#0b193b]/90"
          >
            <div className="mb-3 flex items-center justify-between">
              <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
                New Knowledge Base
              </h5>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                aria-label="Close form"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={kbName}
                onChange={(event) => setKbName(event.target.value)}
                placeholder="Knowledge base name"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
              />
              <input
                type="text"
                value={kbDescription}
                onChange={(event) => setKbDescription(event.target.value)}
                placeholder="Optional description"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
              />
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting || !kbName.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit
              </button>
            </div>
          </form>
        )}

        {/* Learn More Info Box */}
        {showLearnMore && (
          <div className="theme-transition mt-4 rounded-xl border border-slate-200/80 bg-slate-50/90 p-4 text-xs leading-relaxed text-slate-600 dark:border-sky-400/20 dark:bg-[#0b193b]/80 dark:text-slate-300">
            Tenant-isolated knowledge bases organize uploaded documents into `pgvector` semantic
            collections and external connector sync pipelines via `/api/v1/knowledge-bases`.
          </div>
        )}

        {/* Real API Status Notice */}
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
    </div>
  );
}
