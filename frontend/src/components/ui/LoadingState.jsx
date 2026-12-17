import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading workspace data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs"
    >
      <Loader2 className="mb-3 h-7 w-7 animate-spin text-sky-600" />
      <p className="text-sm font-medium text-slate-700">{message}</p>
    </div>
  );
}
