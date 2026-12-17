import { useState } from 'react';
import { ArrowRight, BookOpen, Bot, Check, Copy, PlayCircle, Users, X } from 'lucide-react';
import agentsHeroDark from '@/assets/agents-hero-dark.jpg';
import agentsHeroLight from '@/assets/agents-hero-light.jpg';
import agentsOrbitDark from '@/assets/agents-orbit-dark.jpg';
import agentsOrbitLight from '@/assets/agents-orbit-light.jpg';
import { useAppStore } from '@/store/useAppStore';

export function AgentsPage() {
  const { theme } = useAppStore();
  const [copiedPath, setCopiedPath] = useState(false);
  const [activeInfoPanel, setActiveInfoPanel] = useState(null);

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText('src/features/');
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Ignore clipboard permission errors in restricted browsers.
    }
  };

  return (
    <div className="space-y-6">
      {/* Top AI Agents & Tools Hero Card */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/75 bg-gradient-to-br from-[#f8fbff] via-[#eef4ff] to-[#dceaff] p-5 shadow-sm sm:p-7 dark:border-sky-400/20 dark:bg-gradient-to-br dark:from-[#07122a] dark:via-[#0a1a3d] dark:to-[#0f2759] dark:shadow-xl dark:shadow-black/35">
        {/* Background Hero Artwork */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={agentsHeroLight}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${
              theme === 'light' ? 'opacity-95' : 'opacity-0'
            }`}
          />
          <img
            src={agentsHeroDark}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-500 ${
              theme === 'dark' ? 'opacity-95' : 'opacity-0'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#f7faff]/95 via-[#f2f6ff]/80 to-transparent sm:via-[#f2f6ff]/55 lg:via-[#f2f6ff]/35 dark:from-[#071126]/95 dark:via-[#08152e]/80 dark:to-transparent dark:sm:via-[#08152e]/55 dark:lg:via-[#08152e]/30" />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/30">
              <Bot className="h-6 w-6" />
            </div>

            <div className="max-w-xl">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                AI Agents &amp; Tools
              </h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                Configure specialized enterprise assistants, system prompts, and tool bindings.
              </p>

              {/* Foundation Shell Ready + src/features/ copy badge */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Foundation Shell Ready
                </span>

                <span className="text-slate-300 dark:text-slate-600">|</span>

                <span className="text-xs text-slate-600 dark:text-slate-300">
                  Implement feature components inside
                </span>

                <button
                  type="button"
                  onClick={handleCopyPath}
                  title="Copy feature directory path"
                  className="theme-transition inline-flex items-center gap-1.5 rounded-lg border border-slate-200/85 bg-white/90 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 shadow-xs hover:border-blue-300 dark:border-sky-400/25 dark:bg-[#0d1f47]/85 dark:text-slate-200 dark:hover:border-sky-400/50"
                >
                  <span>src/features/</span>
                  {copiedPath ? (
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 text-slate-400" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="theme-transition inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-blue-200/85 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-md dark:border-sky-400/25 dark:bg-[#0c1d44]/85 dark:text-slate-200">
            <Users className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-sky-400" />
            <span>Module Owner: Member 2 (UI) + Member 1 (Agents)</span>
          </div>
        </div>
      </section>

      {/* Center Showcase Section: Explore Powerful AI Agents */}
      <section className="relative flex min-h-[390px] flex-col items-center justify-center px-4 py-6 text-center">
        {/* Subtle Dot Matrix Accents on Left and Right Flanks */}
        <div
          className="pointer-events-none absolute left-4 top-1/2 hidden h-28 w-20 -translate-y-1/2 opacity-45 md:block dark:opacity-35"
          style={{
            backgroundImage: 'radial-gradient(currentColor 1.4px, transparent 1.4px)',
            backgroundSize: '12px 12px',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-4 top-1/2 hidden h-28 w-20 -translate-y-1/2 opacity-45 md:block dark:opacity-35"
          style={{
            backgroundImage: 'radial-gradient(currentColor 1.4px, transparent 1.4px)',
            backgroundSize: '12px 12px',
          }}
          aria-hidden="true"
        />

        {/* Orbiting AI Chip Illustration */}
        <div className="animate-float-slow relative mb-3 h-52 w-72 sm:h-56 sm:w-80">
          <img
            src={agentsOrbitLight}
            alt="AI Agents and Tools Orbit"
            className={`absolute inset-0 h-full w-full object-contain mix-blend-multiply transition-opacity duration-500 ${
              theme === 'light' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <img
            src={agentsOrbitDark}
            alt="AI Agents and Tools Orbit"
            className={`absolute inset-0 h-full w-full object-contain mix-blend-screen transition-opacity duration-500 ${
              theme === 'dark' ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>

        {/* Heading & Description */}
        <h3 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
          Explore Powerful AI Agents
        </h3>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Build, configure and manage intelligent agents to automate tasks, enhance productivity and
          unlock the power of AI.
        </p>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setActiveInfoPanel((prev) => (prev === 'docs' ? null : 'docs'))}
            className="theme-transition inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-600 sm:text-sm"
          >
            <BookOpen className="h-4 w-4" />
            <span>View Documentation</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveInfoPanel((prev) => (prev === 'learn' ? null : 'learn'))}
            className="theme-transition inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 sm:text-sm dark:border-sky-400/25 dark:bg-[#0d1f47]/80 dark:text-slate-200 dark:hover:bg-[#13295c]"
          >
            <PlayCircle className="h-4 w-4 text-slate-500 dark:text-sky-400" />
            <span>Learn More</span>
          </button>
        </div>

        {/* Toggleable Info Drawer when user clicks View Documentation or Learn More */}
        {activeInfoPanel && (
          <div className="theme-transition mt-5 w-full max-w-xl rounded-2xl border border-blue-200/80 bg-white/90 p-4 text-left text-xs leading-relaxed text-slate-600 shadow-sm backdrop-blur-md dark:border-sky-400/25 dark:bg-[#081533]/90 dark:text-slate-300">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold text-slate-900 dark:text-white">
                {activeInfoPanel === 'docs'
                  ? 'Agents Module Documentation'
                  : 'Enterprise Agent Capabilities'}
              </span>
              <button
                type="button"
                onClick={() => setActiveInfoPanel(null)}
                aria-label="Close panel"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {activeInfoPanel === 'docs' ? (
              <p>
                Agent UI components live inside{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800 dark:bg-white/10 dark:text-slate-200">
                  frontend/src/features/agents/
                </code>{' '}
                and pair with Member 1 backend agent services in{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800 dark:bg-white/10 dark:text-slate-200">
                  backend/app/services/agents/
                </code>
                .
              </p>
            ) : (
              <p>
                Configure specialized system prompts, bind tenant-isolated knowledge bases, and
                attach tools such as document retrieval, code helpers, and analytics connectors.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
