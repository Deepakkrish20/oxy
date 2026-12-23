import { Link, useLocation } from 'react-router-dom';
import { Moon, PanelLeftClose, PanelLeftOpen, Settings, Sun, X } from 'lucide-react';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { AccountPopover } from '@/components/layout/AccountPopover';
import { ROUTES } from '@/constants/routes';
import { WINDOW_HOME_ROUTES } from '@/lib/sidebarConfig';
import { useAppStore } from '@/store/useAppStore';

export function SidebarTab({
  icon: Icon,
  to,
  onClick,
  selected = false,
  badge = null,
  rightSlot = null,
  folded = false,
  tooltip,
  danger = false,
  children,
}) {
  const selectedClass = selected
    ? 'bg-[var(--sidebar-active)] text-white font-medium shadow-xs'
    : danger
      ? 'text-rose-300 hover:bg-rose-500/20 hover:text-white'
      : 'text-[var(--sidebar-text-muted)] hover:bg-[var(--sidebar-hover)] hover:text-white';

  const content = (
    <>
      {Icon && (
        <Icon
          className={`h-4 w-4 shrink-0 ${
            selected ? 'text-white' : danger ? 'text-rose-300' : 'text-current opacity-85'
          }`}
        />
      )}
      {!folded && <span className="min-w-0 flex-1 truncate text-left">{children}</span>}
      {!folded && badge}
      {!folded && rightSlot}
    </>
  );

  const baseClass = `group relative flex items-center ${
    folded ? 'mx-auto h-9 w-9 justify-center px-0' : 'h-8.5 w-full gap-2.5 px-2.5'
  } rounded-lg text-[13px] transition-colors duration-150 ${selectedClass}`;

  const wrapWithTooltip = (element) =>
    folded && tooltip ? (
      <div className="group/tip relative flex justify-center">
        {element}
        <div
          role="tooltip"
          className="pointer-events-none absolute top-1/2 left-full z-50 ml-2.5 -translate-y-1/2 whitespace-nowrap rounded-md border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-2.5 py-1 text-xs font-medium text-[var(--text-05)] opacity-0 shadow-[var(--shadow-box-01)] transition-opacity duration-100 group-hover/tip:opacity-100 dark:bg-[var(--background-tint-03)]"
        >
          {tooltip}
        </div>
      </div>
    ) : (
      element
    );

  if (to) {
    return wrapWithTooltip(
      <Link
        to={to}
        onClick={onClick}
        title={folded ? tooltip || (typeof children === 'string' ? children : undefined) : undefined}
        className={baseClass}
        aria-label={tooltip || undefined}
      >
        {content}
      </Link>
    );
  }

  return wrapWithTooltip(
    <button
      type="button"
      onClick={onClick}
      title={folded ? tooltip || (typeof children === 'string' ? children : undefined) : undefined}
      className={baseClass}
      aria-label={tooltip || undefined}
    >
      {content}
    </button>
  );
}

export function SidebarSection({ title, action = null, folded = false, children }) {
  return (
    <div className={`flex flex-col ${folded ? 'gap-1 pt-2' : 'pt-3 first:pt-1'}`}>
      {!folded && title && (
        <div className="group/section flex items-center justify-between px-2.5 pb-1.5">
          <span className="truncate text-[11px] font-semibold tracking-wider text-[var(--sidebar-text-dim)]">
            {title}
          </span>
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              aria-label={action.label}
              title={action.label}
              className="flex h-5 w-5 items-center justify-center rounded text-[var(--sidebar-text-dim)] transition hover:bg-[var(--sidebar-hover)] hover:text-white"
            >
              <action.icon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

export function BrandedSidebarHeader({
  railWindow = 'chat',
  folded = false,
  onToggleFold,
  onNavigate,
  children,
}) {
  const homeTo =
    railWindow === 'admin'
      ? WINDOW_HOME_ROUTES.chat
      : WINDOW_HOME_ROUTES[railWindow] || WINDOW_HOME_ROUTES.chat;

  return (
    <div
      className={`flex shrink-0 flex-col gap-2.5 pt-3 pb-2 ${
        folded ? 'items-center px-2' : 'px-2.5'
      }`}
    >
      <div
        className={`flex items-center ${
          folded ? 'flex-col gap-2' : 'justify-between gap-2 px-1'
        }`}
      >
        <Link
          to={homeTo}
          onClick={onNavigate}
          aria-label={railWindow === 'admin' ? 'Return to CUBE Chats' : 'CUBE Workspace Home'}
          className="inline-flex items-center rounded-lg py-0.5 transition-opacity hover:opacity-90"
        >
          <CubeLogo size="sm" showWordmark={!folded} inverted />
        </Link>

        <div className="flex items-center gap-1.5">
          {!folded && railWindow === 'admin' && (
            <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
              Admin
            </span>
          )}
          {onToggleFold && (
            <button
              type="button"
              onClick={onToggleFold}
              title={folded ? 'Expand sidebar (Ctrl+Shift+S)' : 'Collapse sidebar (Ctrl+Shift+S)'}
              aria-label={folded ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--sidebar-text-muted)] transition hover:bg-[var(--sidebar-hover)] hover:text-white"
            >
              {folded ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {!folded && children && <div className="flex flex-col gap-1">{children}</div>}
    </div>
  );
}

export function SidebarFooter({
  mode = 'workspace',
  folded = false,
  onNavigate,
}) {
  const location = useLocation();
  const { theme, toggleTheme, windowLastPaths } = useAppStore();

  const adminTarget = windowLastPaths.admin || ROUTES.ADMIN_INDEXING;

  return (
    <div
      className={`mt-auto flex shrink-0 flex-col gap-1 border-t border-[var(--sidebar-border)] py-2 ${
        folded ? 'items-center px-2' : 'px-2.5'
      }`}
    >
      {mode === 'admin' ? (
        <SidebarTab
          icon={X}
          to={ROUTES.CHAT}
          folded={folded}
          tooltip="Exit Admin Panel"
          onClick={onNavigate}
        >
          Exit Admin Panel
        </SidebarTab>
      ) : (
        <SidebarTab
          icon={Settings}
          to={adminTarget}
          folded={folded}
          tooltip="Admin Panel"
          onClick={onNavigate}
        >
          Admin Panel
        </SidebarTab>
      )}

      <div className={`flex items-center gap-1 ${folded ? 'flex-col' : ''}`}>
        <div className="min-w-0 flex-1">
          <AccountPopover
            pathname={location.pathname}
            onNavigate={onNavigate}
            collapsed={folded}
            darkSurface
          />
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          aria-label="Toggle Light/Dark theme"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--sidebar-text-muted)] transition hover:bg-[var(--sidebar-hover)] hover:text-white"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
