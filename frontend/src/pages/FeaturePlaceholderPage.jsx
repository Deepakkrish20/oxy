export function FeaturePlaceholderPage({ title, owner, description }) {
  return (
    <div className="theme-transition rounded-2xl border border-slate-200/85 bg-white/85 p-6 shadow-sm backdrop-blur-xl dark:border-blue-500/20 dark:bg-[#081330]/85 dark:shadow-xl dark:shadow-black/30">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-blue-500/15">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
        <span className="rounded-md bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 dark:bg-blue-500/15 dark:text-blue-300">
          Module Owner: {owner}
        </span>
      </div>
      <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">{description}</p>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        Foundation shell ready. Implement feature components inside{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800 dark:bg-white/10 dark:text-slate-200">
          src/features/
        </code>
        .
      </p>
    </div>
  );
}
