import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading workspace data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="theme-transition flex flex-col items-center justify-center rounded-2xl border border-slate-200/85 bg-white/90 p-10 text-center shadow-xs dark:border-blue-500/20 dark:bg-[#0b1838]/75"
    >
      <Loader2 className="mb-3 h-7 w-7 animate-spin text-blue-600 dark:text-cyan-400" />
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{message}</p>
    </div>
  );
}
