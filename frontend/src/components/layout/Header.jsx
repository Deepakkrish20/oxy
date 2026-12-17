import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  ChevronDown,
  Database,
  FileText,
  Home,
  Layers,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { useAppStore } from '@/store/useAppStore';

const QUICK_NAV_ITEMS = [
  {
    label: 'Overview',
    description: 'Platform health and connectivity',
    to: ROUTES.HOME,
    icon: Home,
  },
  {
    label: 'AI Chat',
    description: 'Conversational RAG assistant',
    to: ROUTES.CHAT,
    icon: MessageSquare,
  },
  {
    label: 'Documents',
    description: 'Enterprise document ingestion',
    to: ROUTES.DOCUMENTS,
    icon: FileText,
  },
  {
    label: 'Knowledge Base',
    description: 'Tenant-isolated vector collections',
    to: ROUTES.KNOWLEDGE_BASE,
    icon: Database,
  },
  {
    label: 'AI Agents',
    description: 'Assistant prompts and tool bindings',
    to: ROUTES.AGENTS,
    icon: Bot,
  },
  {
    label: 'Admin & RBAC',
    description: 'Access control and audit logs',
    to: ROUTES.ADMIN,
    icon: ShieldCheck,
  },
];

export function Header() {
  const { sidebarOpen, toggleSidebar, setMobileMenuOpen, theme, setTheme } = useAppStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef(null);
  const searchContainerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (event.key === 'Escape') {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredItems = QUICK_NAV_ITEMS.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return item.label.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
  });

  const handleSelectRoute = (to) => {
    setSearchFocused(false);
    setSearchQuery('');
    navigate(to);
  };

  return (
    <header className="theme-transition relative z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md sm:px-6 dark:border-blue-500/15 dark:bg-[#07112a]/80">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="theme-transition rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-white/10"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={toggleSidebar}
          className="theme-transition hidden rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:inline-flex dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          aria-label="Toggle sidebar"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-5 w-5" />
          ) : (
            <PanelLeftOpen className="h-5 w-5" />
          )}
        </button>

        {/* Search bar matching reference UI */}
        <div ref={searchContainerRef} className="relative w-full max-w-md">
          <div className="theme-transition flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-1.5 shadow-xs focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-blue-400/20 dark:bg-[#0b1838]/90 dark:shadow-none dark:focus-within:border-blue-400/50 dark:focus-within:ring-blue-500/20">
            <Search className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search anything... (e.g. AI, documents, agents)"
              aria-label="Search workspace"
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none sm:text-sm dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <kbd className="theme-transition hidden shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-500 sm:inline-block dark:border-blue-400/20 dark:bg-white/5 dark:text-slate-300">
              Ctrl + K
            </kbd>
          </div>

          {searchFocused && (
            <div className="theme-transition absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-xl backdrop-blur-xl dark:border-blue-400/20 dark:bg-[#0b1838]/95 dark:shadow-2xl dark:shadow-black/50">
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => handleSelectRoute(item.to)}
                      className="theme-transition flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-blue-50/80 dark:hover:bg-blue-500/15"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.label}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching sections found.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Navigation Controls */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="hidden h-5 w-px bg-slate-200 md:block dark:bg-blue-500/20" />

        {/* Light / Dark Mode Theme Toggle near Foundation version selector */}
        <div
          role="group"
          aria-label="Theme mode selector"
          className="theme-transition inline-flex items-center rounded-full border border-slate-200/90 bg-slate-100/80 p-0.5 shadow-xs dark:border-blue-400/20 dark:bg-[#0d1c40]/90"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
            aria-label="Switch to Light Mode"
            title="Light Mode"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all duration-300 ${
              theme === 'light'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
            aria-label="Switch to Dark Mode"
            title="Dark Mode"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all duration-300 ${
              theme === 'dark'
                ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/30'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Dark</span>
          </button>
        </div>

        {/* Foundation version selector pill */}
        <button
          type="button"
          className="theme-transition hidden items-center gap-2 rounded-full border border-slate-200/90 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:border-blue-300 hover:bg-blue-50/40 sm:inline-flex dark:border-blue-400/20 dark:bg-[#0d1c40]/90 dark:text-slate-200 dark:hover:border-blue-400/40 dark:hover:bg-[#122552]"
          aria-label="Foundation version selector"
        >
          <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Foundation v0.1</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-400" />
        </button>

        <div className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-blue-500/20" />

        {/* Notification Bell */}
        <button
          type="button"
          aria-label="Notifications"
          className="theme-transition relative rounded-full p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <Bell className="h-4.5 w-4.5" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#07112a]" />
        </button>

        {/* User Avatar linking to Sign In */}
        <Link
          to={ROUTES.LOGIN}
          title="Sign In / Account"
          aria-label="Sign In"
          className="theme-transition flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-semibold text-white shadow-sm shadow-blue-600/25 ring-2 ring-blue-100 hover:scale-105 dark:ring-blue-500/30"
        >
          R
        </Link>
      </div>
    </header>
  );
}
