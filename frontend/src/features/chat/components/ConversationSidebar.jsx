import { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Check,
  Loader2,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

function getBucketLabel(conv) {
  if (conv.is_archived) return 'Archived';
  if (conv.is_pinned) return 'Pinned';

  const rawDate = conv.updated_at || conv.created_at;
  if (!rawDate) return 'Older';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return 'Older';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays <= 7) return 'Previous 7 Days';
  return 'Older';
}

const SECTION_ORDER = ['Pinned', 'Today', 'Yesterday', 'Previous 7 Days', 'Older', 'Archived'];

function groupConversations(conversations) {
  const buckets = new Map();
  for (const label of SECTION_ORDER) {
    buckets.set(label, []);
  }
  for (const conv of conversations) {
    const label = getBucketLabel(conv);
    buckets.get(label).push(conv);
  }
  return SECTION_ORDER.map((label) => ({ label, items: buckets.get(label) })).filter(
    (section) => section.items.length > 0
  );
}

function formatShortTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  return sameDay
    ? date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function ConversationRow({
  conv,
  isActive,
  isDeleting,
  isBusy,
  onSelect,
  onRename,
  onTogglePin,
  onToggleArchive,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(conv.title || '');

  const commitRename = async () => {
    const cleaned = draftTitle.trim();
    setIsEditing(false);
    if (!cleaned || cleaned === (conv.title || '')) {
      setDraftTitle(conv.title || '');
      return;
    }
    await onRename(conv.id, cleaned);
  };

  return (
    <div
      className={`group theme-transition flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 ${
        isActive
          ? 'border-[var(--border-02)] bg-[var(--background-neutral-00)] text-[var(--text-05)] shadow-[var(--shadow-box-00)]'
          : 'border-transparent text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]'
      }`}
    >
      {isEditing ? (
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <input
            type="text"
            autoFocus
            maxLength={140}
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                commitRename();
              } else if (event.key === 'Escape') {
                setDraftTitle(conv.title || '');
                setIsEditing(false);
              }
            }}
            aria-label="Rename conversation"
            className="min-w-0 flex-1 rounded-lg border border-teal-500 bg-white px-2 py-1 text-xs font-medium text-zinc-900 focus:outline-none dark:border-teal-400 dark:bg-[#0c1015] dark:text-white"
          />
          <button
            type="button"
            onClick={commitRename}
            title="Save title"
            aria-label="Save conversation title"
            className="rounded-md p-1 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftTitle(conv.title || '');
              setIsEditing(false);
            }}
            title="Cancel rename"
            aria-label="Cancel rename"
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onSelect(conv.id)}
            className="flex min-w-0 flex-1 items-start gap-2 text-left"
          >
            <MessageSquare
              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                conv.is_pinned ? 'text-emerald-500' : 'text-[var(--theme-primary-05)]'
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">
                {conv.title || 'Untitled Conversation'}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                <span>{formatShortTime(conv.updated_at || conv.created_at)}</span>
                {conv.is_archived && (
                  <span className="rounded bg-zinc-200/80 px-1 text-[9px] font-medium text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                    Archived
                  </span>
                )}
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              disabled={isBusy}
              onClick={(event) => {
                event.stopPropagation();
                onTogglePin(conv.id, !conv.is_pinned);
              }}
              title={conv.is_pinned ? 'Unpin conversation' : 'Pin conversation'}
              aria-label={conv.is_pinned ? 'Unpin conversation' : 'Pin conversation'}
              className={`rounded-lg p-1 transition-colors ${
                conv.is_pinned
                  ? 'text-[var(--theme-primary-05)] hover:bg-[var(--theme-primary-00)]'
                  : 'text-[var(--text-02)] hover:bg-[var(--background-tint-03)] hover:text-[var(--text-05)]'
              }`}
            >
              {conv.is_pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={(event) => {
                event.stopPropagation();
                setDraftTitle(conv.title || '');
                setIsEditing(true);
              }}
              title="Rename conversation"
              aria-label={`Rename ${conv.title || 'conversation'}`}
              className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-200/80 hover:text-zinc-800 dark:hover:bg-white/10 dark:hover:text-zinc-100"
            >
              <Pencil className="h-3 w-3" />
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={(event) => {
                event.stopPropagation();
                onToggleArchive(conv.id, !conv.is_archived);
              }}
              title={conv.is_archived ? 'Restore from archive' : 'Archive conversation'}
              aria-label={conv.is_archived ? 'Unarchive conversation' : 'Archive conversation'}
              className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-200/80 hover:text-zinc-800 dark:hover:bg-white/10 dark:hover:text-zinc-100"
            >
              {conv.is_archived ? (
                <ArchiveRestore className="h-3 w-3" />
              ) : (
                <Archive className="h-3 w-3" />
              )}
            </button>

            <button
              type="button"
              disabled={isDeleting || isBusy}
              onClick={(event) => {
                event.stopPropagation();
                onDelete(conv.id);
              }}
              title="Delete conversation"
              aria-label={`Delete ${conv.title || 'conversation'}`}
              className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-rose-100 hover:text-rose-600 disabled:opacity-40 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
            >
              {isDeleting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function ConversationSidebar({
  conversations,
  isLoading,
  activeConversationId,
  deletingId,
  updatingId,
  searchQuery = '',
  showArchived = false,
  onSearchChange,
  onToggleArchived,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onTogglePinConversation,
  onToggleArchiveConversation,
  onDeleteConversation,
}) {
  const [confirmDeleteConv, setConfirmDeleteConv] = useState(null);
  const sections = groupConversations(conversations);

  return (
    <aside className="theme-transition flex max-h-56 w-full shrink-0 flex-col rounded-2xl border border-zinc-200/90 bg-white/92 p-3 shadow-sm backdrop-blur-xl lg:max-h-full lg:w-72 dark:border-white/[0.08] dark:bg-[#10151b]/95 dark:shadow-xl dark:shadow-black/40">
      <button
        type="button"
        onClick={onNewChat}
        className="theme-transition mb-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-teal-600/25 hover:from-teal-700 hover:to-emerald-700"
      >
        <Plus className="h-4 w-4" />
        <span>New Chat</span>
      </button>

      {/* Search & Archive Controls */}
      <div className="mb-2.5 space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange?.(event.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            className="theme-transition w-full rounded-xl border border-zinc-200/90 bg-zinc-50/80 py-1.5 pr-7 pl-8 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-white/[0.09] dark:bg-[#161c24] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-teal-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange?.('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            History ({conversations.length})
          </span>
          <button
            type="button"
            onClick={() => onToggleArchived?.(!showArchived)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold transition-colors ${
              showArchived
                ? 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200'
                : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200'
            }`}
          >
            <Archive className="h-3 w-3" />
            <span>{showArchived ? 'Archived On' : 'Archived'}</span>
          </button>
        </div>
      </div>

      {/* Grouped Thread List */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-xs text-zinc-500 dark:text-zinc-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
            Loading chats...
          </div>
        ) : sections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 px-3 py-6 text-center text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            {searchQuery
              ? 'No matching conversations found.'
              : 'No conversations yet. Start a new chat!'}
          </div>
        ) : (
          sections.map((section) => (
            <div key={section.label} className="space-y-1">
              <p className="px-2 text-[10px] font-bold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
                {section.label}
              </p>
              {section.items.map((conv) => (
                <ConversationRow
                  key={conv.id}
                  conv={conv}
                  isActive={conv.id === activeConversationId}
                  isDeleting={deletingId === conv.id}
                  isBusy={updatingId === conv.id}
                  onSelect={onSelectConversation}
                  onRename={(id, title) => onRenameConversation?.(id, title)}
                  onTogglePin={(id, isPinned) => onTogglePinConversation?.(id, isPinned)}
                  onToggleArchive={(id, isArchived) =>
                    onToggleArchiveConversation?.(id, isArchived)
                  }
                  onDelete={() =>
                    setConfirmDeleteConv({
                      id: conv.id,
                      title: conv.title || 'Untitled Conversation',
                    })
                  }
                />
              ))}
            </div>
          ))
        )}
      </div>

      {confirmDeleteConv && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete conversation"
          onClick={() => !deletingId && setConfirmDeleteConv(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cube-surface-elevated w-full max-w-sm rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] p-5 text-[var(--text-05)] shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[var(--text-05)]">
                  Delete conversation?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-03)]">
                  Are you sure you want to delete{' '}
                  <span className="font-medium text-[var(--text-05)]">
                    &ldquo;{confirmDeleteConv.title}&rdquo;
                  </span>
                  ? This cannot be undone.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDeleteConv(null)}
                className="cube-btn-secondary px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={async () => {
                  await onDeleteConversation?.(confirmDeleteConv.id);
                  setConfirmDeleteConv(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {deletingId ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
