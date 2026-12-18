import { Loader2, MessageSquare, Plus, Trash2 } from 'lucide-react';

function formatRelativeDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ConversationSidebar({
  conversations,
  isLoading,
  activeConversationId,
  deletingId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
}) {
  return (
    <aside className="theme-transition flex w-full shrink-0 flex-col rounded-2xl border border-slate-200/85 bg-white/90 p-3 shadow-sm backdrop-blur-xl lg:w-72 dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
      <button
        type="button"
        onClick={onNewChat}
        className="theme-transition mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-500/25 hover:from-blue-600 hover:to-indigo-600"
      >
        <Plus className="h-4 w-4" />
        <span>New Conversation</span>
      </button>

      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Recent History
        </span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {conversations.length}
        </span>
      </div>

      <div className="max-h-60 flex-1 space-y-1 overflow-y-auto pr-1 lg:max-h-[540px]">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-500" />
            Loading chats...
          </div>
        ) : conversations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200/80 px-3 py-6 text-center text-xs text-slate-500 dark:border-sky-400/20 dark:text-slate-400">
            No conversations yet. Start a new chat!
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isDeleting = deletingId === conv.id;
            return (
              <div
                key={conv.id}
                className={`group theme-transition flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                  isActive
                    ? 'border-blue-300 bg-blue-50/90 text-blue-900 dark:border-sky-400/45 dark:bg-[#102657]/90 dark:text-white'
                    : 'border-transparent text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-white/5'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conv.id)}
                  className="flex min-w-0 flex-1 items-start gap-2 text-left"
                >
                  <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500 dark:text-sky-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">
                      {conv.title || 'Untitled Conversation'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                      {formatRelativeDate(conv.updated_at || conv.created_at)}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  title="Delete conversation"
                  aria-label={`Delete ${conv.title || 'conversation'}`}
                  className="rounded-lg p-1 text-slate-400 opacity-75 transition-opacity hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100 disabled:opacity-40 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
