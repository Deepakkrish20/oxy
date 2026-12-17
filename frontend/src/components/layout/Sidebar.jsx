import { NavLink } from 'react-router-dom';
import {
  Activity,
  Bot,
  Database,
  FileText,
  Home,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useHealthQuery } from '@/hooks/useHealthQuery';
import { useAppStore } from '@/store/useAppStore';

const NAV_ITEMS = [
  { label: 'Overview', to: ROUTES.HOME, icon: Home },
  { label: 'AI Chat', to: ROUTES.CHAT, icon: MessageSquare },
  { label: 'Documents', to: ROUTES.DOCUMENTS, icon: FileText },
  { label: 'Knowledge Base', to: ROUTES.KNOWLEDGE_BASE, icon: Database },
  { label: 'AI Agents', to: ROUTES.AGENTS, icon: Bot },
  { label: 'Admin & RBAC', to: ROUTES.ADMIN, icon: ShieldCheck },
];

export function Sidebar() {
  const { sidebarOpen, mobileMenuOpen, setMobileMenuOpen } = useAppStore();
  const { data, isLoading, isError } = useHealthQuery();

  const statusLabel = isLoading
    ? 'Checking Services...'
    : isError
      ? 'Backend Offline'
      : data
        ? 'All Systems Online'
        : 'All Systems Online';

  const statusColorClass = isLoading
    ? 'text-amber-600 dark:text-amber-400'
    : isError
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-emerald-600 dark:text-emerald-400';

  const dotColorClass = isLoading
    ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.75)]'
    : isError
      ? 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.75)]'
      : 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]';

  const renderNavContent = (isExpanded) => (
    <nav
      className="relative z-10 flex flex-1 flex-col gap-1.5 px-3 py-5"
      aria-label="Primary Navigation"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === ROUTES.HOME}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `theme-transition group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                isActive
                  ? 'border border-blue-200/80 bg-gradient-to-r from-blue-100/95 via-sky-100/80 to-indigo-100/75 text-blue-600 shadow-xs dark:border-sky-400/35 dark:from-[#173c7a]/95 dark:via-[#143369]/90 dark:to-[#0d224a]/85 dark:text-white dark:shadow-lg dark:shadow-blue-950/50'
                  : 'border border-transparent text-slate-600 hover:bg-slate-100/85 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/6 dark:hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                    isActive
                      ? 'text-blue-600 dark:text-white'
                      : 'text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-slate-100'
                  }`}
                />
                {isExpanded && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  const renderStatusCard = (isExpanded) => (
    <div className="relative z-10 mt-auto p-3">
      {isExpanded ? (
        <div className="theme-transition flex items-center justify-between gap-2 rounded-2xl border border-slate-200/85 bg-gradient-to-r from-white/95 to-sky-50/85 px-3.5 py-3 shadow-xs backdrop-blur-md dark:border-blue-400/20 dark:bg-gradient-to-r dark:from-[#0b1736]/95 dark:to-[#0f1f47]/90 dark:shadow-lg dark:shadow-black/30">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotColorClass}`} />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                System Status
              </p>
              <p className={`truncate text-[11px] font-medium ${statusColorClass}`}>
                {statusLabel}
              </p>
            </div>
          </div>
          <svg
            viewBox="0 0 36 20"
            className="h-5 w-8 shrink-0 text-cyan-500 dark:text-cyan-400"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M1 10H8L11.5 3.5L15.5 16.5L19.5 6L23 13.5L25.5 10H35"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      ) : (
        <div
          title={`System Status: ${statusLabel}`}
          className="theme-transition flex items-center justify-center rounded-2xl border border-slate-200/85 bg-white/90 p-3 shadow-xs dark:border-blue-400/20 dark:bg-[#0b1736]/95"
        >
          <Activity className={`h-4 w-4 ${statusColorClass}`} />
        </div>
      )}
    </div>
  );

  const renderSidebarDecor = () => (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 h-48 overflow-hidden"
      aria-hidden="true"
    >
      {/* Light mode soft wave */}
      <svg
        viewBox="0 0 260 160"
        className="h-full w-full opacity-80 transition-opacity duration-300 dark:opacity-0"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="sidebarWaveLight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        <path
          d="M0 95 C 65 60, 145 130, 260 75 L 260 160 L 0 160 Z"
          fill="url(#sidebarWaveLight)"
        />
      </svg>

      {/* Dark mode subtle blue mist & wave */}
      <svg
        viewBox="0 0 260 180"
        className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300 dark:opacity-100"
        preserveAspectRatio="none"
      >
        <defs>
          <radialGradient id="sidebarGlowDark" cx="25%" cy="82%" r="78%">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#071022" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="260" height="180" fill="url(#sidebarGlowDark)" />
        <path
          d="M0 105 C 75 72, 150 135, 260 85 L 260 180 L 0 180 Z"
          fill="#1e40af"
          fillOpacity="0.16"
        />
      </svg>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`theme-transition relative hidden overflow-hidden border-r border-slate-200/80 bg-white/85 backdrop-blur-xl transition-all duration-300 lg:flex lg:flex-col dark:border-sky-400/12 dark:bg-[#071022]/92 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        {renderSidebarDecor()}

        <div className="relative z-10 flex h-16 items-center gap-3 border-b border-slate-200/70 px-4 dark:border-blue-500/15">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 text-sm font-bold text-white shadow-md shadow-blue-500/30">
            AI
          </div>
          {sidebarOpen && (
            <div className="overflow-hidden">
              <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Enterprise AI
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Knowledge Platform
              </p>
            </div>
          )}
        </div>

        {renderNavContent(sidebarOpen)}
        {renderStatusCard(sidebarOpen)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="theme-transition relative z-50 flex w-68 flex-col overflow-hidden bg-white shadow-2xl dark:bg-[#060f26]">
            {renderSidebarDecor()}
            <div className="relative z-10 flex h-16 items-center justify-between border-b border-slate-200/70 px-4 dark:border-blue-500/15">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white shadow-md shadow-blue-500/30">
                  AI
                </div>
                <div>
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">
                    Enterprise AI
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Knowledge Platform
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavContent(true)}
            {renderStatusCard(true)}
          </aside>
        </div>
      )}
    </>
  );
}
