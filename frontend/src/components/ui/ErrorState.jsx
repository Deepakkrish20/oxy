import { AlertCircle, RefreshCw } from 'lucide-react';

export function ErrorState({
  title = 'Unable to load data',
  message = 'Please verify the backend service is running and try again.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="theme-transition relative overflow-hidden rounded-2xl border border-rose-200/90 bg-gradient-to-r from-rose-50/95 via-red-50/90 to-pink-100/85 p-5 text-slate-900 shadow-xs sm:p-6 dark:border-rose-500/35 dark:bg-gradient-to-r dark:from-[#4b1c29]/85 dark:via-[#341626]/90 dark:to-[#1d1329]/90 dark:text-slate-100 dark:shadow-lg dark:shadow-black/35"
    >
      {/* Decorative blush/magenta wave layers matching reference UI */}
      <svg
        viewBox="0 0 600 180"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 opacity-75 transition-opacity duration-300 dark:opacity-0"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="errorWaveLight" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fecdd3" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#fda4af" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <path
          d="M90,180 C210,120 310,35 450,55 C525,65 565,30 600,15 L600,180 Z"
          fill="url(#errorWaveLight)"
        />
        <path
          d="M170,180 C280,145 360,85 485,95 C545,100 575,75 600,60 L600,180 Z"
          fill="#fecdd3"
          fillOpacity="0.35"
        />
      </svg>

      <svg
        viewBox="0 0 600 180"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 opacity-0 transition-opacity duration-300 dark:opacity-100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="errorWaveDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9f1239" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#e11d48" stopOpacity="0.32" />
          </linearGradient>
        </defs>
        <path
          d="M90,180 C210,120 310,35 450,55 C525,65 565,30 600,15 L600,180 Z"
          fill="url(#errorWaveDark)"
        />
        <path
          d="M180,180 C290,140 370,85 495,95 C550,100 580,75 600,60 L600,180 Z"
          fill="#f43f5e"
          fillOpacity="0.22"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
        {/* Alert Icon Circle */}
        <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30 ring-8 ring-rose-500/12 dark:ring-rose-500/20">
          <AlertCircle className="h-7 w-7 stroke-[2.25]" />
        </div>

        {/* Vertical divider */}
        <div className="hidden h-16 w-0.5 shrink-0 rounded-full bg-red-600/80 sm:block dark:bg-rose-400/70" />

        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold tracking-tight text-red-900 dark:text-white">
            {title}
          </h3>
          <p className="mt-1 text-sm text-slate-700 dark:text-rose-100/85">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="theme-transition mt-4 inline-flex items-center gap-2 rounded-full border border-rose-300/90 bg-white/95 px-4 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-rose-50 dark:border-rose-400/45 dark:bg-[#231428]/80 dark:text-white dark:hover:bg-[#331a38]"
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
