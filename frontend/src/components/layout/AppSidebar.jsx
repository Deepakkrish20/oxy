import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AppRail } from '@/components/layout/AppRail';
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

const PEEK_OPEN_DELAY_MS = 120;
const PEEK_SWITCH_DELAY_MS = 80;
const PEEK_CLOSE_DELAY_MS = 250;
const PEEK_FADE_MS = 150;
const PEEK_DOCK_MS = 320;

export function AppSidebar() {
  const location = useLocation();
  const activeWindow = getSidebarWindow(location.pathname);
  const {
    sidebarFolded,
    setSidebarFolded,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
    recordWindowPath,
  } = useAppStore();

  const [peekWindow, setPeekWindow] = useState(null);
  const [peekClosing, setPeekClosing] = useState(false);
  const [docking, setDocking] = useState(false);

  const columnRef = useRef(null);
  const openTimerRef = useRef(null);
  const closeTimerRef = useRef(null);
  const fadeTimerRef = useRef(null);
  const dockTimerRef = useRef(null);

  // Record last visited URL inside each rail window so switching back restores context.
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

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    openTimerRef.current = null;
    closeTimerRef.current = null;
    fadeTimerRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (dockTimerRef.current) clearTimeout(dockTimerRef.current);
    };
  }, [clearTimers]);

  const dismissPeek = useCallback(() => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (!peekWindow) return;
    setPeekClosing(true);
    fadeTimerRef.current = setTimeout(() => {
      setPeekClosing(false);
      setPeekWindow(null);
    }, PEEK_FADE_MS);
  }, [peekWindow]);

  useEffect(() => {
    if (!peekWindow) return;
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        dismissPeek();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [peekWindow, dismissPeek]);

  const handleTabPointerEnter = useCallback(
    (windowKey) => {
      if (!sidebarFolded) return;
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
        setPeekClosing(false);
      }
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      const delay = peekWindow ? PEEK_SWITCH_DELAY_MS : PEEK_OPEN_DELAY_MS;
      openTimerRef.current = setTimeout(() => {
        setPeekWindow(windowKey);
      }, delay);
    },
    [sidebarFolded, peekWindow]
  );

  const handleTabPointerLeave = useCallback(() => {
    if (!sidebarFolded) return;
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (peekWindow && !closeTimerRef.current) {
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        dismissPeek();
      }, PEEK_CLOSE_DELAY_MS);
    }
  }, [sidebarFolded, peekWindow, dismissPeek]);

  const handlePanelPointerEnter = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
      setPeekClosing(false);
    }
  }, []);

  const handlePanelPointerLeave = useCallback(() => {
    if (!sidebarFolded || !peekWindow) return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      dismissPeek();
    }, PEEK_CLOSE_DELAY_MS);
  }, [sidebarFolded, peekWindow, dismissPeek]);

  const handleUnfoldFromRail = useCallback(() => {
    if (sidebarFolded && peekWindow) {
      clearTimers();
      setPeekClosing(false);
      setDocking(true);
      setSidebarFolded(false);
      setPeekWindow(null);
      if (dockTimerRef.current) clearTimeout(dockTimerRef.current);
      dockTimerRef.current = setTimeout(() => {
        setDocking(false);
      }, PEEK_DOCK_MS);
      return;
    }
    setSidebarFolded(false);
  }, [sidebarFolded, peekWindow, clearTimers, setSidebarFolded]);

  const shownWindow = sidebarFolded && peekWindow ? peekWindow : activeWindow;

  const renderPanelContent = (closeDrawer) => {
    if (shownWindow === 'agents') {
      return <AgentsSidebarContent onNavigate={closeDrawer} />;
    }
    if (shownWindow === 'scheduled') {
      return <ScheduledSidebarContent onNavigate={closeDrawer} />;
    }
    if (shownWindow === 'customize') {
      return <CustomizeSidebarContent onNavigate={closeDrawer} />;
    }
    if (shownWindow === 'settings') {
      return <SettingsSidebarContent onNavigate={closeDrawer} />;
    }
    if (shownWindow === 'admin') {
      return <AdminSidebarContent onNavigate={closeDrawer} />;
    }
    return <ChatSidebarContent onNavigate={closeDrawer} />;
  };

  return (
    <>
      {/* Desktop Two-Column Railed Sidebar */}
      <aside
        ref={columnRef}
        className="cube-sidebar-column hidden md:flex"
        data-folded={String(sidebarFolded)}
        data-peek={String(Boolean(sidebarFolded && peekWindow))}
        data-peek-closing={String(peekClosing)}
        data-docking={String(docking)}
        aria-label="Workspace Sidebar"
      >
        <AppRail
          activeWindow={activeWindow}
          pathname={location.pathname}
          folded={sidebarFolded}
          onToggleFold={() => {
            clearTimers();
            setPeekWindow(null);
            setPeekClosing(false);
            toggleSidebar();
          }}
          onUnfold={handleUnfoldFromRail}
          onTabPointerEnter={handleTabPointerEnter}
          onTabPointerLeave={handleTabPointerLeave}
        />

        <div
          className="cube-sidebar-panel"
          onPointerEnter={handlePanelPointerEnter}
          onPointerLeave={handlePanelPointerLeave}
        >
          {renderPanelContent(undefined)}
        </div>
      </aside>

      {/* Mobile Two-Column Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full shadow-[var(--shadow-box-02)]">
            <AppRail
              activeWindow={activeWindow}
              pathname={location.pathname}
              folded={false}
              onToggleFold={() => setMobileMenuOpen(false)}
              onNavigate={() => setMobileMenuOpen(false)}
            />
            <div className="cube-sidebar-panel border-r border-[var(--border-01)]">
              {renderPanelContent(() => setMobileMenuOpen(false))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
