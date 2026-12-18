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
    return 'bg-rose-100 text-rose-700 border-rose-200/80 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/35';
  }
  if (ext === 'DOCX' || ext === 'DOC') {
    return 'bg-blue-100 text-blue-700 border-blue-200/80 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-400/35';
  }
  if (ext === 'CSV' || ext === 'XLSX' || ext === 'XLS') {
    return 'bg-emerald-100 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/35';
  }
  if (ext === 'PPTX' || ext === 'PPT') {
    return 'bg-amber-100 text-amber-700 border-amber-200/80 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/35';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-500/20 dark:text-slate-200 dark:border-slate-400/35';
}

export function getFileBadge(ext) {
  const toneClass =
    ext === 'PDF'
      ? 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
      : ext === 'DOCX' || ext === 'DOC'
        ? 'bg-blue-50 text-blue-600 border-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30'
        : ext === 'CSV' || ext === 'XLSX'
          ? 'bg-emerald-50 text-emerald-600 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
          : 'bg-amber-50 text-amber-600 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30';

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
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Indexed
      </span>
    );
  }
  if (normalized === 'processing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Processing
      </span>
    );
  }
  if (normalized === 'failed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/90 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertCircle className="h-3.5 w-3.5" />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/90 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300">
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
