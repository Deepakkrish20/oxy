import { Bot, Sparkles } from 'lucide-react';

export function EntryPickerPopover({
  open = false,
  trigger = '/',
  entries = [],
  selectedIndex = 0,
  onSelect,
  onHoverIndex,
}) {
  if (!open || entries.length === 0) return null;

  const isSkill = trigger === '/';

  return (
    <div
      role="listbox"
      aria-label={isSkill ? 'Slash skills' : 'Mention agents'}
      className="cube-surface-elevated absolute bottom-full left-0 z-50 mb-2 w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] p-1.5 shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]"
    >
      <div className="mb-1 flex items-center justify-between border-b border-[var(--border-01)] px-2.5 py-1.5 text-[10px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
        <span>{isSkill ? 'Composer Skills (/)' : 'AI Agents (@)'}</span>
        <span>Enter to select • Esc to close</span>
      </div>

      <div className="max-h-56 space-y-1 overflow-y-auto px-0.5 py-0.5">
        {entries.map((entry, idx) => {
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={entry.id || entry.slug}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => onHoverIndex?.(idx)}
              onMouseDown={(event) => {
                event.preventDefault();
                onSelect(entry);
              }}
              className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                isSelected
                  ? 'bg-[var(--theme-primary-01)] text-[var(--text-05)]'
                  : 'text-[var(--text-04)] hover:bg-[var(--background-tint-02)]'
              }`}
            >
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
                {isSkill ? <Sparkles className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-05)]">
                    {trigger}
                    {isSkill ? entry.slug : entry.name}
                  </span>
                  {entry.category && (
                    <span className="rounded bg-[var(--background-tint-02)] px-1.5 py-0.5 text-[10px] text-[var(--text-03)]">
                      {entry.category}
                    </span>
                  )}
                </div>
                {entry.description && (
                  <p className="line-clamp-1 text-[11px] text-[var(--text-03)]">
                    {entry.description}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
