import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AdminSidebarContent } from '@/components/layout/sidebars/AdminSidebarContent';
import { ChatSidebarContent } from '@/components/layout/sidebars/ChatSidebarContent';
import {
  AgentsSidebarContent,
  CustomizeSidebarContent,
  ScheduledSidebarContent,
  SettingsSidebarContent,
} from '@/components/layout/sidebars/WindowSidebars';
import { getSidebarWindow } from '@/lib/sidebarConfig';
import { useAppStore } from '@/store/useAppStore';

export function AppSidebar() {
  const location = useLocation();
  const activeWindow = getSidebarWindow(location.pathname);
  const {
    sidebarFolded,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
    recordWindowPath,
  } = useAppStore();

  // Record last visited URL inside each workspace window so switching back restores context.
  useEffect(() => {
    const fullPath = `${location.pathname}${location.search}`;
    recordWindowPath(activeWindow, fullPath);
  }, [activeWindow, location.pathname, location.search, recordWindowPath]);

  // Close mobile drawer when route changes.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, setMobileMenuOpen]);

  // Global Ctrl+Shift+S / Cmd+Shift+S shortcut to fold or unfold sidebar.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

  const renderPanelContent = ({ folded, onToggleFold, closeDrawer }) => {
    if (activeWindow === 'agents') {
      return (
        <AgentsSidebarContent
          folded={folded}
          onToggleFold={onToggleFold}
          onNavigate={closeDrawer}
        />
      );
    }
    if (activeWindow === 'scheduled') {
      return (
        <ScheduledSidebarContent
          folded={folded}
          onToggleFold={onToggleFold}
          onNavigate={closeDrawer}
        />
      );
    }
    if (activeWindow === 'customize') {
      return (
        <CustomizeSidebarContent
          folded={folded}
          onToggleFold={onToggleFold}
          onNavigate={closeDrawer}
        />
      );
    }
    if (activeWindow === 'settings') {
      return (
        <SettingsSidebarContent
          folded={folded}
          onToggleFold={onToggleFold}
          onNavigate={closeDrawer}
        />
      );
    }
    if (activeWindow === 'admin') {
      return (
        <AdminSidebarContent
          folded={folded}
          onToggleFold={onToggleFold}
          onNavigate={closeDrawer}
        />
      );
    }
    return (
      <ChatSidebarContent
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={closeDrawer}
      />
    );
  };

  return (
    <>
      {/* Desktop Unified Single-Column Navy Sidebar */}
      <aside
        className="cube-sidebar-column hidden md:flex"
        data-folded={String(sidebarFolded)}
        aria-label="Workspace Sidebar"
      >
        <div className="cube-sidebar-panel">
          {renderPanelContent({
            folded: sidebarFolded,
            onToggleFold: toggleSidebar,
            closeDrawer: undefined,
          })}
        </div>
      </aside>

      {/* Mobile Unified Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 shadow-[var(--shadow-box-02)]">
            <div className="cube-sidebar-panel border-r border-[var(--sidebar-border)]">
              {renderPanelContent({
                folded: false,
                onToggleFold: () => setMobileMenuOpen(false),
                closeDrawer: () => setMobileMenuOpen(false),
              })}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
