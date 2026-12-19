export function StatusBadge({ status }) {
  const normalized = String(status || 'unknown').toLowerCase();
  const styles =
    normalized === 'healthy'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
      : normalized === 'degraded' || normalized === 'pending'
        ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
        : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';

  return (
    <span
      className={`theme-transition inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${styles}`}
    >
      {normalized}
    </span>
  );
}
