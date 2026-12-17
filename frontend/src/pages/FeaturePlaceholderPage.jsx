export function FeaturePlaceholderPage({ title, owner, description }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <span className="rounded-md bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700">
          Module Owner: {owner}
        </span>
      </div>
      <p className="mt-4 text-sm text-slate-600">{description}</p>
      <p className="mt-3 text-xs text-slate-500">
        Foundation shell ready. Implement feature components inside{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">src/features/</code>.
      </p>
    </div>
  );
}
