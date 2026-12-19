import { ArrowLeft, ArrowRight, Clock, ExternalLink, FileText, PanelRightOpen } from 'lucide-react';
import {
  formatRelativeTime,
  formatSourceOrigin,
  formatSourceTitle,
} from '@/features/chat/components/sourceFormatters';
import { SourceTypeIcon } from '@/features/chat/components/sourceUtils';

export function SourceDetailsCard({
  citations = [],
  currentIndex = 0,
  onPrev,
  onNext,
  onInspectDocument,
}) {
  const citation = citations[currentIndex];
  if (!citation) return null;

  const title = formatSourceTitle(citation, currentIndex);
  const origin = formatSourceOrigin(citation);
  const relTime = formatRelativeTime(citation.updated_at);
  const showNav = citations.length > 1;
  const isFirst = currentIndex <= 0;
  const isLast = currentIndex >= citations.length - 1;

  return (
    <div className="cube-surface-elevated w-80 overflow-hidden rounded-2xl p-3 text-left shadow-xl">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)]">
            <SourceTypeIcon sourceType={citation.source_type} className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--text-05)]">{title}</p>
            <p className="truncate text-[10px] text-[var(--text-02)]">
              {origin} • Chunk {citation.chunk_index}
            </p>
          </div>
        </div>

        {showNav && (
          <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] px-1 py-0.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={onPrev}
              aria-label="Previous citation"
              className="rounded p-0.5 text-[var(--text-03)] hover:text-[var(--text-05)] disabled:opacity-35"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
            <span className="px-1 font-mono text-[10px] text-[var(--text-03)]">
              {currentIndex + 1}/{citations.length}
            </span>
            <button
              type="button"
              disabled={isLast}
              onClick={onNext}
              aria-label="Next citation"
              className="rounded p-0.5 text-[var(--text-03)] hover:text-[var(--text-05)] disabled:opacity-35"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      <p className="line-clamp-4 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-2 text-[11px] leading-relaxed text-[var(--text-04)]">
        {citation.snippet}
      </p>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-03)]">
          {typeof citation.score === 'number' && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--theme-primary-01)] px-1.5 py-0.5 font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
              <FileText className="h-2.5 w-2.5" />
              Match {(citation.score * 100).toFixed(0)}%
            </span>
          )}
          {relTime && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--background-tint-02)] px-1.5 py-0.5">
              <Clock className="h-2.5 w-2.5" />
              {relTime}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {citation.source_url && (
            <a
              href={citation.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-01)] px-2 py-1 text-[10px] font-medium text-[var(--text-04)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
            >
              <ExternalLink className="h-2.5 w-2.5" />
              Open
            </a>
          )}
          {onInspectDocument && (
            <button
              type="button"
              onClick={() => onInspectDocument(citation, currentIndex)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--theme-primary-05)] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[var(--theme-primary-04)]"
            >
              <PanelRightOpen className="h-2.5 w-2.5" />
              Inspect
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
