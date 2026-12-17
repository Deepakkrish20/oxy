export function StatusBadge({ status }) {
  const normalized = String(status || 'unknown').toLowerCase();
  const styles =
    normalized === 'healthy'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : normalized === 'degraded' || normalized === 'pending'
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-red-50 text-red-700 border-red-200';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${styles}`}
    >
      {normalized}
    </span>
  );
}
