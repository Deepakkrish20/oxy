import { ExternalLink, Eye, MessageSquare, Sparkles } from 'lucide-react';
import {
  formatRelativeTime,
  formatSourceOrigin,
  formatSourceTitle,
} from '@/features/chat/components/sourceFormatters';
import { SourceTypeIcon } from '@/features/chat/components/sourceUtils';

function HighlightedSnippet({ text = '', highlights = [] }) {
  if (!text) return null;
  const cleanTerms = Array.from(
    new Set(
      (highlights || [])
        .map((t) => String(t).trim())
        .filter((t) => t.length >= 2)
    )
  );
  if (cleanTerms.length === 0) {
    return <p className="line-clamp-3 text-xs leading-relaxed text-[var(--text-03)]">{text}</p>;
  }

  const escaped = cleanTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(re);

  return (
    <p className="line-clamp-3 text-xs leading-relaxed text-[var(--text-03)]">
      {parts.map((part, idx) => {
        const isMatch = cleanTerms.some((t) => t.toLowerCase() === part.toLowerCase());
        return isMatch ? (
          <mark
            key={idx}
            className="rounded bg-[var(--theme-primary-01)] px-0.5 font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        );
      })}
    </p>
  );
}

export function SearchResultCard({ item, selected = false, onPreview, onAskAi }) {
  const title = formatSourceTitle(item);
  const origin = formatSourceOrigin(item);
  const relTime = formatRelativeTime(item.updated_at);
  const scorePct = typeof item.score === 'number' ? Math.round(Math.min(1, Math.max(0, item.score)) * 100) : null;

  return (
    <article
      className={`cube-surface group p-4 transition-all ${
        selected
          ? 'border-[var(--theme-primary-05)] ring-1 ring-[var(--theme-primary-05)]'
          : 'hover:border-[var(--border-02)]'
      }`}
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onPreview?.(item)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
            <SourceTypeIcon sourceType={item.source_type} className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-[var(--text-05)] group-hover:text-[var(--theme-primary-05)] dark:group-hover:text-[var(--theme-primary-04)]">
              {title}
            </h3>
            <p className="truncate text-[11px] text-[var(--text-02)]">
              {origin}
              {item.knowledge_base_name ? ` • ${item.knowledge_base_name}` : ''}
              {` • Chunk #${item.chunk_index}`}
              {relTime ? ` • ${relTime}` : ''}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {scorePct !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--theme-primary-01)] px-2 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
              <Sparkles className="h-2.5 w-2.5" />
              {scorePct}% match
            </span>
          )}
        </div>
      </div>

      <HighlightedSnippet text={item.content} highlights={item.highlights} />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-01)] pt-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPreview?.(item)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-04)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
          >
            <Eye className="h-3 w-3" />
            <span>Preview Chunks</span>
          </button>

          {item.source_url && (
            <a
              href={item.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-04)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Open Link</span>
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAskAi?.(item)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--theme-primary-01)] px-2.5 py-1 text-[11px] font-semibold text-[var(--theme-primary-05)] hover:bg-[var(--theme-primary-05)] hover:text-white dark:text-[var(--theme-primary-04)] dark:hover:text-white"
        >
          <MessageSquare className="h-3 w-3" />
          <span>Ask AI about this</span>
        </button>
      </div>
    </article>
  );
}
