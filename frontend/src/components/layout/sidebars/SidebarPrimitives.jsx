import { Link } from 'react-router-dom';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { WINDOW_HOME_ROUTES } from '@/lib/sidebarConfig';

export function SidebarTab({
  icon: Icon,
  to,
  onClick,
  selected = false,
  badge = null,
  rightSlot = null,
  folded = false,
  tooltip,
  variant = 'panel',
  danger = false,
  children,
}) {
  const hoverClass =
    variant === 'rail'
      ? 'hover:bg-[var(--background-tint-04)]'
      : 'hover:bg-[var(--background-tint-03)]';

  const selectedClass = selected
    ? 'bg-[var(--background-neutral-00)] text-[var(--text-05)] shadow-[var(--shadow-box-00)] font-medium'
    : danger
      ? 'text-rose-600 dark:text-rose-400 ' + hoverClass
      : 'text-[var(--text-03)] hover:text-[var(--text-05)] ' + hoverClass;

  const content = (
    <>
      {Icon && (
        <Icon
          className={`h-4 w-4 shrink-0 ${
            selected
              ? 'text-[var(--theme-primary-05)]'
              : danger
                ? 'text-rose-500'
                : 'text-current opacity-85'
          }`}
        />
      )}
      {!folded && <span className="min-w-0 flex-1 truncate text-left">{children}</span>}
      {!folded && badge}
      {!folded && rightSlot}
    </>
  );

  const baseClass = `group relative flex w-full items-center ${
    folded ? 'h-9 w-9 justify-center px-0' : 'h-8.5 gap-2.5 px-2.5'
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
      <Link to={to} onClick={onClick} className={baseClass} aria-label={tooltip || undefined}>
        {content}
      </Link>
    );
  }

  return wrapWithTooltip(
    <button type="button" onClick={onClick} className={baseClass} aria-label={tooltip || undefined}>
      {content}
    </button>
  );
}

export function SidebarSection({ title, action = null, children }) {
  return (
    <div className="flex flex-col pt-3 first:pt-1">
      {title && (
        <div className="group/section flex items-center justify-between px-2.5 pb-1.5">
          <span className="truncate text-[11px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
            {title}
          </span>
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              aria-label={action.label}
              title={action.label}
              className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-02)] opacity-75 transition hover:bg-[var(--background-tint-03)] hover:text-[var(--text-05)] hover:opacity-100"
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

export function BrandedSidebarHeader({ railWindow = 'chat', onNavigate, children }) {
  const homeTo =
    railWindow === 'admin'
      ? WINDOW_HOME_ROUTES.chat
      : WINDOW_HOME_ROUTES[railWindow] || WINDOW_HOME_ROUTES.chat;

  return (
    <div className="flex shrink-0 flex-col gap-3 px-2.5 pt-3.5 pb-2">
      <div className="flex items-center justify-between px-1">
        <Link
          to={homeTo}
          onClick={onNavigate}
          aria-label={railWindow === 'admin' ? 'Return to CUBE Chats' : 'CUBE Workspace Home'}
          className="inline-flex items-center rounded-lg py-0.5 transition-opacity hover:opacity-85"
        >
          <CubeLogo size="sm" showWordmark />
        </Link>
        {railWindow === 'admin' && (
          <span className="rounded-md bg-[var(--theme-primary-01)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--theme-primary-05)] uppercase">
            Admin
          </span>
        )}
      </div>
      {children && <div className="flex flex-col gap-1">{children}</div>}
    </div>
  );
}
