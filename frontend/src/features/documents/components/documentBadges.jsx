import { AlertCircle, CheckCircle2, Clock, FileText, Loader2 } from 'lucide-react';

export function inferDocumentExtension(doc) {
  const source = doc?.storage_key || doc?.title || '';
  const match = source.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (match) {
    return match[1].toUpperCase();
  }
  const contentType = (doc?.content_type || '').toLowerCase();
  if (contentType.includes('pdf')) return 'PDF';
  if (contentType.includes('wordprocessingml') || contentType.includes('msword')) return 'DOCX';
  if (contentType.includes('presentationml')) return 'PPTX';
  if (contentType.includes('csv')) return 'CSV';
  if (contentType.includes('spreadsheetml') || contentType.includes('excel')) return 'XLSX';
  if (contentType.includes('markdown')) return 'MD';
  return 'TXT';
}

export function getTypePillClass(ext) {
  if (ext === 'PDF') {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30';
  }
  if (ext === 'DOCX' || ext === 'DOC') {
    return 'bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] border-[var(--border-01)]';
  }
  if (ext === 'CSV' || ext === 'XLSX' || ext === 'XLS') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30';
  }
  if (ext === 'PPTX' || ext === 'PPT') {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30';
  }
  return 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-white/10 dark:text-zinc-200 dark:border-white/15';
}

export function getFileBadge(ext) {
  const toneClass =
    ext === 'PDF'
      ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
      : ext === 'DOCX' || ext === 'DOC'
        ? 'bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)] border-[var(--border-01)]'
        : ext === 'CSV' || ext === 'XLSX'
          ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
          : 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30';

  return (
    <div
      className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg border text-[9px] font-bold tracking-tight ${toneClass}`}
    >
      <FileText className="h-3.5 w-3.5" />
      <span className="mt-0.5 leading-none">{ext.slice(0, 4)}</span>
    </div>
  );
}

export function getStatusPill(status) {
  const normalized = (status || 'pending').toLowerCase();

  if (normalized === 'indexed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Indexed
      </span>
    );
  }
  if (normalized === 'processing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Processing
      </span>
    );
  }
  if (normalized === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertCircle className="h-3.5 w-3.5" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-01)] bg-[var(--theme-primary-00)] px-2.5 py-1 text-xs font-semibold text-[var(--theme-primary-05)]">
      <Clock className="h-3.5 w-3.5" />
      Pending
    </span>
  );
}

export function formatDocumentDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
