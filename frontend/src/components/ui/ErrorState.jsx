import { AlertCircle, RefreshCw } from 'lucide-react';

export function ErrorState({
  title = 'Unable to load data',
  message = 'Please verify the backend service is running and try again.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="theme-transition relative overflow-hidden rounded-2xl border border-rose-200/90 bg-gradient-to-r from-rose-50/95 via-white to-rose-50/70 p-5 text-zinc-900 shadow-xs sm:p-6 dark:border-rose-500/30 dark:bg-gradient-to-r dark:from-[#261118]/95 dark:via-[#1b1116]/95 dark:to-[#121318]/95 dark:text-zinc-100"
    >
      <div className="relative z-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-600 text-white shadow-md shadow-rose-600/25">
          <AlertCircle className="h-6 w-6" />
        </div>

        <div className="hidden h-14 w-0.5 shrink-0 rounded-full bg-rose-300 sm:block dark:bg-rose-500/40" />

        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold tracking-tight text-rose-950 dark:text-white">
            {title}
          </h3>
          <p className="mt-1 text-sm text-zinc-600 dark:text-rose-100/80">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="theme-transition mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-800 shadow-xs hover:bg-rose-50 dark:border-rose-400/35 dark:bg-[#23141a] dark:text-white dark:hover:bg-[#311922]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
