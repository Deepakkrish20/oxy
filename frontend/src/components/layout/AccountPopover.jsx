import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronLeft,
  HelpCircle,
  Info,
  LogIn,
  LogOut,
  Moon,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useHealthQuery } from '@/hooks/useHealthQuery';
import { getSidebarWindow } from '@/lib/sidebarConfig';
import { clearAuthTokens } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';

export function AccountPopover({
  pathname,
  onNavigate,
  collapsed = false,
  darkSurface = false,
}) {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('main'); // 'main' | 'about' | 'notifications'
  const { currentUser, isAuthenticated, setCurrentUser, theme, toggleTheme, windowLastPaths } =
    useAppStore();
  const { data: healthData, isError: healthError } = useHealthQuery();

  const inSettings = getSidebarWindow(pathname) === 'settings';
  const displayName = currentUser?.name || 'Admin';
  const displayEmail = currentUser?.email || 'admin@cube.local';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
        setView('main');
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        if (view !== 'main') {
          setView('main');
        } else {
          setOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, view]);

  const goTo = (to) => {
    setOpen(false);
    setView('main');
    onNavigate?.();
    navigate(to);
  };

  const handleSignOut = async () => {
    setOpen(false);
    setView('main');
    try {
      await authService.logout();
    } catch {
      // Ignore network logout failures and clear local credentials anyway.
    }
    clearAuthTokens();
    setCurrentUser(null);
    navigate(ROUTES.LOGIN);
  };

  const unreadAlerts = healthError ? 1 : 0;

  return (
    <div ref={rootRef} className={`relative ${collapsed ? 'flex justify-center' : 'w-full'}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setView('main');
        }}
        aria-label={`Account menu (${displayName})`}
        aria-expanded={open}
        title={displayName}
        className={`relative flex items-center rounded-lg transition-colors ${
          collapsed
            ? 'h-9 w-9 justify-center'
            : 'h-9 w-full justify-start gap-2.5 px-2.5 text-left'
        } ${
          darkSurface
            ? open || inSettings
              ? 'bg-[var(--sidebar-active)] text-white'
              : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white'
            : open || inSettings
              ? 'bg-[var(--background-neutral-00)] text-[var(--text-05)] shadow-[var(--shadow-box-00)]'
              : 'hover:bg-[var(--background-tint-04)]'
        }`}
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold text-white ring-1 ring-white/25">
          {initials || 'AD'}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{displayName}</span>
        )}
        {unreadAlerts > 0 && (
          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Account Menu"
          className="animate-fade-slide-up fixed bottom-14 left-3 z-50 w-68 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-1.5 text-[var(--text-05)] shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]"
        >
          {view === 'main' && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text-05)]">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-02)]">{displayEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('about')}
                  title="About CUBE"
                  aria-label="About CUBE"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-03)] transition hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="my-0.5 h-px bg-[var(--border-01)]" />

              <button
                type="button"
                onClick={() => goTo(windowLastPaths.settings || ROUTES.SETTINGS_ACCOUNT)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-04)] transition hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-03)]" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => setView('notifications')}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-04)] transition hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
              >
                <span className="flex items-center gap-2.5">
                  <Bell className="h-3.5 w-3.5 text-[var(--text-03)]" />
                  <span>Notifications</span>
                </span>
                {unreadAlerts > 0 && (
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                    {unreadAlerts}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-04)] transition hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
              >
                <span className="flex items-center gap-2.5">
                  {theme === 'dark' ? (
                    <Moon className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
                  ) : (
                    <Sun className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  <span>Theme: {theme === 'dark' ? 'Dark' : 'Light'}</span>
                </span>
                <span className="rounded border border-[var(--border-01)] px-1.5 py-0.5 text-[10px] text-[var(--text-02)]">
                  Switch
                </span>
              </button>

              <button
                type="button"
                onClick={() => goTo(ROUTES.OVERVIEW)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-04)] transition hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--text-03)]" />
                <span>Platform Overview & Guide</span>
              </button>

              <div className="my-0.5 h-px bg-[var(--border-01)]" />

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(ROUTES.LOGIN)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--theme-primary-05)] transition hover:bg-[var(--theme-primary-00)]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          )}

          {view === 'about' && (
            <div className="flex flex-col gap-2 p-1">
              <button
                type="button"
                onClick={() => setView('main')}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-[var(--text-04)] hover:bg-[var(--background-tint-02)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>About CUBE</span>
              </button>
              <div className="space-y-1.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-02)]">Platform</span>
                  <span className="font-semibold text-[var(--text-05)]">CUBE Enterprise AI</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-02)]">Version</span>
                  <span className="font-mono text-[11px] text-[var(--text-04)]">
                    {healthData?.version || '0.1.0'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-02)]">API Status</span>
                  <span
                    className={`font-medium ${
                      healthError ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {healthError ? 'Offline' : 'Connected'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {view === 'notifications' && (
            <div className="flex flex-col gap-2 p-1">
              <button
                type="button"
                onClick={() => setView('main')}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-[var(--text-04)] hover:bg-[var(--background-tint-02)]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Notifications</span>
              </button>
              <div className="space-y-2 p-2 text-xs">
                {healthError ? (
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-2.5 text-rose-600 dark:text-rose-300">
                    Backend health endpoint did not respond. Check API server.
                  </div>
                ) : (
                  <div className="rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] p-3 text-center text-[var(--text-03)]">
                    You are all caught up. Background services and vector indexing are healthy.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
