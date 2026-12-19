import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading workspace data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="theme-transition onyx-surface flex flex-col items-center justify-center p-10 text-center"
    >
      <Loader2 className="mb-3 h-7 w-7 animate-spin text-[var(--theme-primary-05)]" />
      <p className="text-sm font-medium text-[var(--text-04)]">{message}</p>
    </div>
  );
}
