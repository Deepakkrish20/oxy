import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  CornerDownLeft,
  MessageSquare,
  Moon,
  PanelLeft,
  Search,
  SquarePen,
  Sun,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useConversationsQuery } from '@/hooks/useChatQueries';
import { ADMIN_SIDEBAR_SECTIONS, WORKSPACE_NAV_SHORTCUTS } from '@/lib/sidebarConfig';
import { useAppStore } from '@/store/useAppStore';

function formatRelativeTime(isoValue) {
  if (!isoValue) return '';
  const timestamp = new Date(isoValue).getTime();
  if (Number.isNaN(timestamp)) return '';
  const diffMinutes = Math.max(1, Math.round((Date.now() - timestamp) / 60000));
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d`;
  return new Date(timestamp).toLocaleDateString();
}

function HighlightMatch({ text, query }) {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = String(text || '').split(regex);
  if (parts.length === 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <span key={idx} className="font-semibold text-[var(--theme-primary-05)]">
        {part}
      </span>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    )
  );
}

export function GlobalCommandMenu() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const {
    commandMenuOpen,
    setCommandMenuOpen,
    toggleCommandMenu,
    toggleSidebar,
    triggerNewChatSession,
    theme,
    toggleTheme,
  } = useAppStore();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'chats'
  const [activeIndex, setActiveIndex] = useState(0);

  const conversationsQuery = useConversationsQuery(
    { includeArchived: false, q: '' },
    { enabled: commandMenuOpen }
  );
  const conversations = useMemo(
    () => conversationsQuery.data?.data?.items || [],
    [conversationsQuery.data]
  );

  // Global Cmd/Ctrl+K hotkey
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        toggleCommandMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleCommandMenu]);

  useEffect(() => {
    if (commandMenuOpen) {
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    } else {
      setQuery('');
      setFilterMode('all');
      setActiveIndex(0);
    }
  }, [commandMenuOpen]);

  const closeMenu = useCallback(() => setCommandMenuOpen(false), [setCommandMenuOpen]);

  const allEntries = useMemo(() => {
    const term = query.trim().toLowerCase();

    const matchedChats = conversations.filter((conv) =>
      (conv.title || 'Untitled conversation').toLowerCase().includes(term)
    );
    const previewChats = filterMode === 'all' && !term ? matchedChats.slice(0, 4) : matchedChats;

    const entries = [];

    if (!term && matchedChats.length > 4 && filterMode === 'all') {
      entries.push({
        id: 'filter-all-chats',
        group: 'Recent Chats',
        kind: 'filter',
        label: `Show all recent chats (${matchedChats.length})`,
        icon: Search,
        run: () => setFilterMode('chats'),
      });
    }

    previewChats.forEach((conv) => {
      entries.push({
        id: `chat-${conv.id}`,
        group: 'Recent Chats',
        kind: 'chat',
        label: conv.title || 'Untitled conversation',
        meta: formatRelativeTime(conv.updated_at || conv.created_at),
        icon: MessageSquare,
        run: () => {
          closeMenu();
          navigate(`${ROUTES.CHAT}?conversation=${encodeURIComponent(conv.id)}`);
        },
      });
    });

    if (filterMode === 'all') {
      const actionShortcuts = [
        {
          id: 'act-new-chat',
          label: 'New Chat Session',
          shortcut: 'New',
          icon: SquarePen,
          run: () => {
            closeMenu();
            navigate(ROUTES.CHAT);
            triggerNewChatSession();
          },
        },
        {
          id: 'act-toggle-sidebar',
          label: 'Toggle Sidebar',
          shortcut: 'Ctrl+Shift+S',
          icon: PanelLeft,
          run: () => {
            closeMenu();
            toggleSidebar();
          },
        },
        {
          id: 'act-toggle-theme',
          label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`,
          shortcut: 'Theme',
          icon: theme === 'dark' ? Sun : Moon,
          run: () => {
            closeMenu();
            toggleTheme();
          },
        },
      ];

      actionShortcuts
        .filter((item) => item.label.toLowerCase().includes(term))
        .forEach((item) => {
          entries.push({
            ...item,
            group: 'Actions & Shortcuts',
            kind: 'action',
          });
        });

      WORKSPACE_NAV_SHORTCUTS.filter((item) => item.label.toLowerCase().includes(term)).forEach(
        (item) => {
          entries.push({
            id: item.id,
            group: 'Navigation',
            kind: 'nav',
            label: item.label,
            icon: item.icon,
            run: () => {
              closeMenu();
              navigate(item.to);
            },
          });
        }
      );

      if (term) {
        ADMIN_SIDEBAR_SECTIONS.flatMap((section) => section.items)
          .filter((item) => item.label.toLowerCase().includes(term))
          .forEach((item) => {
            entries.push({
              id: `admin-${item.id}`,
              group: 'Admin Pages',
              kind: 'admin',
              label: `Admin: ${item.label}`,
              icon: item.icon,
              run: () => {
                closeMenu();
                navigate(item.to);
              },
            });
          });
      }
    }

    return entries;
  }, [
    conversations,
    query,
    filterMode,
    theme,
    closeMenu,
    navigate,
    triggerNewChatSession,
    toggleSidebar,
    toggleTheme,
  ]);

  useEffect(() => {
    if (activeIndex >= allEntries.length) {
      setActiveIndex(Math.max(0, allEntries.length - 1));
    }
  }, [allEntries.length, activeIndex]);

  if (!commandMenuOpen) return null;

  const handleInputKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (allEntries.length > 0) {
        setActiveIndex((prev) => (prev + 1) % allEntries.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (allEntries.length > 0) {
        setActiveIndex((prev) => (prev - 1 + allEntries.length) % allEntries.length);
      }
      return;
    }
    if (event.key === 'Enter' && allEntries[activeIndex]) {
      event.preventDefault();
      allEntries[activeIndex].run();
      return;
    }
    if (event.key === 'Backspace' && !query && filterMode !== 'all') {
      setFilterMode('all');
    }
  };

  let lastGroup = null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
      onClick={closeMenu}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-slide-up flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]"
      >
        {/* Header Input Bar */}
        <div className="flex items-center gap-2 border-b border-[var(--border-01)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-02)]" />
          {filterMode === 'chats' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--theme-primary-01)] px-2 py-0.5 text-xs font-medium text-[var(--theme-primary-05)]">
              Chats
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                aria-label="Remove chats filter"
                className="hover:opacity-75"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search recent chats, jump to pages, or run shortcuts..."
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="rounded p-1 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Scrollable Command List */}
        <div className="max-h-80 overflow-y-auto p-2">
          {allEntries.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-02)]">
              No matching conversations or workspace commands found.
            </div>
          ) : (
            allEntries.map((entry, idx) => {
              const Icon = entry.icon;
              const isHighlighted = idx === activeIndex;
              const showGroupHeader = entry.group !== lastGroup;
              lastGroup = entry.group;

              return (
                <Fragment key={entry.id}>
                  {showGroupHeader && (
                    <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-semibold tracking-wider text-[var(--text-02)] uppercase first:pt-1">
                      {entry.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={entry.run}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      isHighlighted
                        ? 'bg-[var(--background-tint-02)] text-[var(--text-05)] dark:bg-[var(--background-tint-03)]'
                        : 'text-[var(--text-04)] hover:bg-[var(--background-tint-02)]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isHighlighted ? 'text-[var(--theme-primary-05)]' : 'text-[var(--text-02)]'
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      <HighlightMatch text={entry.label} query={query} />
                    </span>
                    {isHighlighted ? (
                      <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-[var(--text-02)]" />
                    ) : entry.meta ? (
                      <span className="shrink-0 text-[11px] text-[var(--text-02)]">
                        {entry.meta}
                      </span>
                    ) : entry.shortcut ? (
                      <kbd className="shrink-0 rounded border border-[var(--border-01)] px-1.5 py-0.5 text-[10px] text-[var(--text-02)]">
                        {entry.shortcut}
                      </kbd>
                    ) : null}
                  </button>
                </Fragment>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-[var(--border-01)] bg-[var(--background-tint-01)] px-4 py-2 text-[11px] text-[var(--text-02)] dark:bg-[var(--background-tint-01)]">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <ArrowUpDown className="h-3 w-3" /> Select
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" /> Open
            </span>
          </div>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
