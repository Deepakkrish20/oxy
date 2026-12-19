import { useLocation } from 'react-router-dom';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { useHealthQuery } from '@/hooks/useHealthQuery';
import { ROUTE_TITLES } from '@/lib/sidebarConfig';
import { useAppStore } from '@/store/useAppStore';

export function TopContextBar({ className = '' }) {
  const location = useLocation();
  const { setMobileMenuOpen, setCommandMenuOpen, theme, toggleTheme } = useAppStore();
  const { isLoading, isError } = useHealthQuery();

  const meta = ROUTE_TITLES[location.pathname] || {
    windowLabel: 'CUBE',
    title: 'Workspace',
  };

  return (
    <header
      className={`theme-transition flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-01)] bg-[var(--background-tint-01)]/95 px-3 backdrop-blur-md sm:px-5 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-03)] transition hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)] md:hidden"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <div className="md:hidden">
          <CubeLogo size="xs" showWordmark />
        </div>

        <div className="hidden min-w-0 items-center gap-2 text-xs md:flex">
          <span className="font-medium text-[var(--text-02)]">{meta.windowLabel}</span>
          <span className="text-[var(--text-01)]">/</span>
          <span className="truncate font-semibold text-[var(--text-05)]">{meta.title}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCommandMenuOpen(true)}
          className="hidden items-center gap-2 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1 text-xs text-[var(--text-02)] transition hover:border-[var(--border-02)] hover:text-[var(--text-04)] sm:inline-flex dark:bg-[var(--background-tint-02)]"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Quick search...</span>
          <kbd className="rounded border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-1.5 py-0.2 text-[10px] font-medium dark:bg-[var(--background-tint-03)]">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setCommandMenuOpen(true)}
          aria-label="Quick search"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-03)] hover:bg-[var(--background-tint-02)] sm:hidden"
        >
          <Search className="h-4 w-4" />
        </button>

        <div
          title={
            isLoading
              ? 'Checking backend services'
              : isError
                ? 'Backend API offline'
                : 'Backend API connected'
          }
          className="hidden items-center gap-1.5 rounded-lg border border-[var(--border-01)] px-2 py-1 text-[11px] text-[var(--text-03)] lg:inline-flex"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isLoading ? 'bg-amber-500' : isError ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
          />
          <span>{isLoading ? 'Syncing' : isError ? 'Offline' : 'Healthy'}</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-04)] transition hover:border-[var(--border-02)] hover:text-[var(--text-05)] dark:bg-[var(--background-tint-02)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
          )}
        </button>
      </div>
    </header>
  );
}
