import { ArrowUp, Pencil, Trash2 } from 'lucide-react';

export function QueuedMessageBar({
  queuedMessages = [],
  onSendNow,
  onEdit,
  onDiscard,
  disabled = false,
}) {
  if (!queuedMessages || queuedMessages.length === 0) return null;

  return (
    <div className="mb-2 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2 shadow-[var(--shadow-box-00)]">
      <div className="mb-1 flex items-center justify-between px-1.5 text-[10px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
        <span>Queued Follow-ups ({queuedMessages.length})</span>
        <span>Sends automatically when current run completes</span>
      </div>

      <div className="max-h-32 space-y-1 overflow-y-auto">
        {queuedMessages.map((item, idx) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1.5 text-xs"
          >
            <p className="min-w-0 flex-1 truncate text-[var(--text-05)]">{item.text}</p>
            <div className="flex shrink-0 items-center gap-1">
              {onSendNow && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSendNow(idx)}
                  title="Send now"
                  aria-label="Send queued message now"
                  className="rounded p-1 text-[var(--text-03)] hover:bg-[var(--background-tint-03)] hover:text-[var(--theme-primary-05)] disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              )}
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(idx)}
                  title="Move back to input"
                  aria-label="Edit queued message"
                  className="rounded p-1 text-[var(--text-03)] hover:bg-[var(--background-tint-03)] hover:text-[var(--text-05)]"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onDiscard(idx)}
                title="Discard queued message"
                aria-label="Discard queued message"
                className="rounded p-1 text-[var(--text-03)] hover:bg-rose-500/15 hover:text-rose-500"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
