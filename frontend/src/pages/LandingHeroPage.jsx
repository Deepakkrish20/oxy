import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Database,
  FileText,
  Lock,
  MessageSquare,
  Moon,
  Plug,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { FloatingChatLauncher } from '@/components/hero/FloatingChatLauncher';
import { IsometricConnectorHub } from '@/components/hero/IsometricConnectorHub';
import { ROUTES } from '@/constants/routes';
import { useAppStore } from '@/store/useAppStore';

const PLATFORM_MENU = [
  {
    label: 'Enterprise AI Chat',
    desc: 'Streaming RAG with inline citations',
    to: ROUTES.CHAT,
    icon: MessageSquare,
  },
  {
    label: 'Document Ingestion',
    desc: 'PDF, DOCX, PPTX, CSV & MinIO',
    to: ROUTES.DOCUMENTS,
    icon: FileText,
  },
  {
    label: 'AI Agents & Search',
    desc: 'Hybrid RRF + reranking + tool calls',
    to: ROUTES.AGENTS,
    icon: Bot,
  },
  {
    label: 'Platform Telemetry',
    desc: 'Runtime health & dependency status',
    to: ROUTES.OVERVIEW,
    icon: Cpu,
  },
];

const CONNECTOR_MENU = [
  {
    label: 'Knowledge Collections',
    desc: 'Tenant-scoped pgvector stores',
    to: ROUTES.KNOWLEDGE_BASE,
    icon: Database,
  },
  {
    label: 'External Connectors',
    desc: 'Google Drive, Notion, Slack, GitHub',
    to: ROUTES.ADMIN_CONNECTORS,
    icon: Plug,
  },
  {
    label: 'Admin & Access Control',
    desc: 'RBAC, tenant isolation & security',
    to: ROUTES.ADMIN,
    icon: ShieldCheck,
  },
];

const CAPABILITY_PILLARS = [
  {
    title: 'Grounded RAG & Citations',
    description:
      'Every answer retrieves permission-scoped pgvector chunks with clickable [Source N] verification pills and Markdown/table formatting.',
    to: ROUTES.CHAT,
    cta: 'Try AI Chat',
    icon: Sparkles,
  },
  {
    title: 'Multi-LLM Gateway & Failover',
    description:
      'Switch seamlessly across local Ollama models, Gemini, OpenAI-compatible, Groq, OpenRouter, or Anthropic endpoints with automatic backup routing.',
    to: ROUTES.ADMIN_AI_PROVIDERS,
    cta: 'Explore Models & Providers',
    icon: Cpu,
  },
  {
    title: 'Automated Enterprise Connectors',
    description:
      'Ingest files or schedule recurring background syncs from Web URLs, GitHub, Google Drive, Notion, and Slack with Celery Beat.',
    to: ROUTES.KNOWLEDGE_BASE,
    cta: 'Connect Data Sources',
    icon: Plug,
  },
];

const WORKFLOW_TABS = [
  {
    id: 'chat',
    label: 'AI Chat & Grounding',
    headline: 'Accurate answers anchored to private enterprise sources.',
    summary:
      'Choose a dedicated Agent or query all accessible Knowledge Bases at once with live streaming, inline citation links, and zero fabricated sources.',
    bullets: [
      'Local Ollama & cloud Gemini/OpenAI-compatible routing',
      'Organization-isolated pgvector hybrid & keyword ranking',
      'Real-time source badges under every generated answer',
    ],
    ctaLabel: 'Launch AI Chat',
    ctaTo: ROUTES.CHAT,
  },
  {
    id: 'connectors',
    label: 'Connectors & Ingestion',
    headline: 'Sync team wikis, folders, and repositories automatically.',
    summary:
      'Upload PDF, Word, PowerPoint, and CSV files to MinIO or run scheduled background connector jobs without leaving CUBE.',
    bullets: [
      'Chunked embedding pipeline built on PostgreSQL + pgvector',
      'Support for Web URLs, GitHub, Notion, Google Drive & Slack',
      'Live status telemetry across pending, processing, and indexed states',
    ],
    ctaLabel: 'Manage Connectors',
    ctaTo: ROUTES.KNOWLEDGE_BASE,
  },
  {
    id: 'agents',
    label: 'Agents & Access Control',
    headline: 'Specialized assistants governed by tenant boundaries.',
    summary:
      'Bind custom system prompts, retrieval scopes, and tools to role-scoped CUBE Agents while keeping credentials encrypted with Fernet AES.',
    bullets: [
      'Workspace Agent Studio with tool & knowledge base binding',
      'Strict tenant isolation enforced across API & vector search',
      'Centralized Admin Panel for providers, users, and security policies',
    ],
    ctaLabel: 'Explore Agents Studio',
    ctaTo: ROUTES.AGENTS,
  },
];

export function LandingHeroPage() {
  const { theme, toggleTheme } = useAppStore();
  const [openMenu, setOpenMenu] = useState(null);
  const [activeWorkflow, setActiveWorkflow] = useState('chat');

  const currentTab = WORKFLOW_TABS.find((t) => t.id === activeWorkflow) || WORKFLOW_TABS[0];

  return (
    <div
      onClick={() => openMenu && setOpenMenu(null)}
      className="theme-transition min-h-screen bg-[var(--background-tint-01)] text-[var(--text-04)]"
    >
      {/* Top Navbar */}
      <header className="theme-transition sticky top-0 z-30 border-b border-[var(--border-01)] bg-[var(--background-neutral-00)]/92 backdrop-blur-xl dark:bg-[var(--background-tint-01)]/92">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-7">
            <Link to={ROUTES.HOME} className="flex items-center">
              <CubeLogo size="md" showWordmark />
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Landing Navigation">
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'platform' ? null : 'platform'))}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <span>Product</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--text-02)]" />
                </button>
                {openMenu === 'platform' && (
                  <div className="theme-transition absolute top-full left-0 z-40 mt-2 w-72 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2 shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]">
                    {PLATFORM_MENU.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          to={item.to}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-[var(--background-tint-02)] dark:hover:bg-[var(--background-tint-03)]"
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--theme-primary-05)]" />
                          <div>
                            <p className="text-xs font-semibold text-[var(--text-05)]">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-03)]">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'connectors' ? null : 'connectors'))}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <span>Knowledge</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--text-02)]" />
                </button>
                {openMenu === 'connectors' && (
                  <div className="theme-transition absolute top-full left-0 z-40 mt-2 w-72 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2 shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]">
                    {CONNECTOR_MENU.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.label}
                          to={item.to}
                          onClick={() => setOpenMenu(null)}
                          className="flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-[var(--background-tint-02)] dark:hover:bg-[var(--background-tint-03)]"
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--theme-primary-05)]" />
                          <div>
                            <p className="text-xs font-semibold text-[var(--text-05)]">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-[var(--text-03)]">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              <Link
                to={ROUTES.DOCUMENTS}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
              >
                Documents
              </Link>
              <Link
                to={ROUTES.OVERVIEW}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--text-04)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
              >
                Overview
              </Link>
            </nav>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light or dark theme"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2 text-[var(--text-03)] transition-colors hover:border-[var(--border-02)] hover:text-[var(--text-05)] dark:bg-[var(--background-tint-02)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <span className="hidden items-center gap-1.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-03)] sm:inline-flex dark:bg-[var(--background-tint-02)]">
              <Lock className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              <span>Self-Hosted</span>
            </span>

            <Link to={ROUTES.LOGIN} className="cube-btn-secondary px-3.5 py-1.5 text-xs sm:text-sm">
              Sign In
            </Link>

            <Link to={ROUTES.CHAT} className="cube-btn-primary px-4 py-2 text-xs sm:text-sm">
              Open AI Chat
            </Link>
          </div>
        </div>
      </header>

      {/* Main Hero Canvas */}
      <main className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16">
        <section className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Headline & Dual CTAs */}
          <div className="space-y-6 lg:col-span-5">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-[var(--text-05)] sm:text-5xl">
              Complete Context for Your Humans and{' '}
              <span className="text-[var(--theme-primary-05)]">Agents</span>
            </h1>

            <p className="max-w-md text-base leading-relaxed text-[var(--text-03)]">
              CUBE connects to your enterprise knowledge, uploaded documents, and workspace
              tools—giving teams and AI agents fast, grounded, and citation-verified answers.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={ROUTES.CHAT} className="cube-btn-primary px-5 py-2.5 text-sm">
                Open AI Chat
              </Link>

              <Link to={ROUTES.AUTH_SIGNUP} className="cube-btn-secondary px-5 py-2.5 text-sm">
                <span>Create Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Right Isometric Connector Hub Grid */}
          <div className="lg:col-span-7">
            <IsometricConnectorHub />
          </div>
        </section>

        {/* Enterprise Capabilities Strip */}
        <section className="mt-16 grid gap-5 border-t border-[var(--border-01)] pt-12 md:grid-cols-3">
          {CAPABILITY_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="theme-transition cube-surface flex flex-col justify-between p-6 hover:border-[var(--border-02)]"
              >
                <div>
                  <div className="mb-3.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-bold text-[var(--text-05)]">{pillar.title}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-03)] sm:text-sm">
                    {pillar.description}
                  </p>
                </div>

                <Link
                  to={pillar.to}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-primary-05)] hover:opacity-80"
                >
                  <span>{pillar.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </section>

        {/* Interactive Platform Architecture Showcase */}
        <section className="mt-14 cube-surface overflow-hidden p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-01)] pb-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[var(--theme-primary-05)] uppercase">
                Platform Architecture
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[var(--text-05)] sm:text-2xl">
                Built for private enterprise AI
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-1">
              {WORKFLOW_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveWorkflow(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeWorkflow === tab.id
                      ? 'bg-[var(--background-neutral-00)] text-[var(--text-05)] shadow-[var(--shadow-box-00)] dark:bg-[var(--background-tint-03)]'
                      : 'text-[var(--text-03)] hover:text-[var(--text-05)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <h3 className="text-lg font-bold text-[var(--text-05)] sm:text-xl">
                {currentTab.headline}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-03)]">{currentTab.summary}</p>
              <ul className="space-y-2 pt-1">
                {currentTab.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-center gap-2.5 text-xs text-[var(--text-04)]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--theme-primary-05)]" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2">
                <Link to={currentTab.ctaTo} className="cube-btn-primary">
                  <span>{currentTab.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-[var(--text-05)]">CUBE Stack</span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                  Zero Cost Local Ready
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2">
                  <span className="text-[var(--text-03)]">Vector Engine</span>
                  <span className="font-mono text-[var(--text-05)]">PostgreSQL + pgvector</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2">
                  <span className="text-[var(--text-03)]">Queue &amp; Cache</span>
                  <span className="font-mono text-[var(--text-05)]">Redis + Celery Beat</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2">
                  <span className="text-[var(--text-03)]">Object Storage</span>
                  <span className="font-mono text-[var(--text-05)]">MinIO S3</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2">
                  <span className="text-[var(--text-03)]">Inference Gateway</span>
                  <span className="font-mono text-[var(--text-05)]">Ollama + Multi-LLM</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-[var(--border-01)] pt-8 text-xs text-[var(--text-03)] sm:flex-row">
          <div className="flex items-center gap-3">
            <CubeLogo size="xs" showWordmark />
            <span>&mdash; Enterprise AI Knowledge &amp; Assistant Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to={ROUTES.CHAT} className="hover:text-[var(--text-05)]">
              AI Chat
            </Link>
            <Link to={ROUTES.DOCUMENTS} className="hover:text-[var(--text-05)]">
              Documents
            </Link>
            <Link to={ROUTES.ADMIN} className="hover:text-[var(--text-05)]">
              Admin
            </Link>
            <Link to={ROUTES.LOGIN} className="hover:text-[var(--text-05)]">
              Sign In
            </Link>
          </div>
        </footer>
      </main>

      <FloatingChatLauncher />
    </div>
  );
}
