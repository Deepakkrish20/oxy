import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Clock,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { AccountPopover } from '@/components/layout/AccountPopover';
import { SidebarTab } from '@/components/layout/sidebars/SidebarPrimitives';
import { WINDOW_HOME_ROUTES } from '@/lib/sidebarConfig';
import { useAppStore } from '@/store/useAppStore';

const PRIMARY_RAIL_WINDOWS = [
  { key: 'chat', label: 'Chats', icon: MessageSquare },
  { key: 'agents', label: 'Agents', icon: Bot },
  { key: 'scheduled', label: 'Scheduled', icon: Clock },
  { key: 'customize', label: 'Customize', icon: SlidersHorizontal },
];

export function AppRail({
  activeWindow,
  pathname,
  folded,
  onToggleFold,
  onUnfold,
  onTabPointerEnter,
  onTabPointerLeave,
  onNavigate,
}) {
  const navigate = useNavigate();
  const { windowLastPaths } = useAppStore();

  const handleWindowClick = (event, windowKey) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    onUnfold?.();

    if (activeWindow === windowKey && folded) {
      // Unfolding the currently active window opens the sidebar without navigating away.
      return;
    }

    const destination =
      activeWindow === windowKey
        ? WINDOW_HOME_ROUTES[windowKey]
        : windowLastPaths[windowKey] || WINDOW_HOME_ROUTES[windowKey];
    onNavigate?.();
    navigate(destination);
  };

  return (
    <div
      className="cube-sidebar-rail"
      data-folded={String(folded)}
      onPointerEnter={() => onTabPointerEnter?.(activeWindow)}
      onPointerLeave={() => onTabPointerLeave?.()}
    >
      {/* Top CUBE mark swaps to Fold/Unfold button on rail hover/open */}
      <div className="cube-sidebar-rail-logo-wrap">
        {folded && (
          <div className="cube-sidebar-rail-mark">
            <CubeLogo size="xs" showWordmark={false} />
          </div>
        )}
        <div className="cube-sidebar-rail-fold-btn">
          <button
            type="button"
            onClick={onToggleFold}
            title={folded ? 'Open sidebar (Ctrl+Shift+S)' : 'Close sidebar (Ctrl+Shift+S)'}
            aria-label={folded ? 'Open sidebar' : 'Close sidebar'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-03)] transition hover:bg-[var(--background-tint-04)] hover:text-[var(--text-05)]"
          >
            {folded ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Primary Window Icons */}
      <nav className="flex flex-1 flex-col items-center gap-1" aria-label="Workspace Windows">
        {PRIMARY_RAIL_WINDOWS.map((item) => (
          <div
            key={item.key}
            className="w-full"
            onPointerEnter={(e) => {
              e.stopPropagation();
              onTabPointerEnter?.(item.key);
            }}
            onPointerLeave={(e) => {
              e.stopPropagation();
              onTabPointerLeave?.();
            }}
          >
            <SidebarTab
              icon={item.icon}
              to={WINDOW_HOME_ROUTES[item.key]}
              selected={activeWindow === item.key}
              folded
              variant="rail"
              tooltip={folded ? undefined : item.label}
              onClick={(e) => handleWindowClick(e, item.key)}
            >
              {item.label}
            </SidebarTab>
          </div>
        ))}
      </nav>

      {/* Bottom Rail Footer: Admin Gear + Account Popover */}
      <div className="flex shrink-0 flex-col items-center gap-1 pt-2">
        <div
          className="w-full"
          onPointerEnter={(e) => {
            e.stopPropagation();
            onTabPointerEnter?.('admin');
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            onTabPointerLeave?.();
          }}
        >
          <SidebarTab
            icon={Settings}
            to={WINDOW_HOME_ROUTES.admin}
            selected={activeWindow === 'admin'}
            folded
            variant="rail"
            tooltip={folded ? undefined : 'Admin Panel'}
            onClick={(e) => handleWindowClick(e, 'admin')}
          >
            Admin Panel
          </SidebarTab>
        </div>

        <AccountPopover pathname={pathname} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
