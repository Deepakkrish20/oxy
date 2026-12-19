import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function WorkspaceSectionPage({
  section,
  title,
  description,
  moduleBadge,
  primaryActionLabel = 'Open Workspace Chat',
  primaryActionTo = ROUTES.CHAT,
}) {
  return (
    <div className="space-y-6 pb-8">
      <section className="theme-transition cube-surface bg-dot-grid relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-1 text-[11px] font-semibold text-[var(--theme-primary-05)] dark:bg-[var(--background-tint-03)]">
              <Layers className="h-3.5 w-3.5" />
              <span>{section}</span>
              {moduleBadge && (
                <span className="border-l border-[var(--border-01)] pl-2 text-[var(--text-03)]">
                  {moduleBadge}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-05)]">{title}</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-03)]">{description}</p>
          </div>

          <Link to={primaryActionTo} className="cube-btn-primary shrink-0">
            <span>{primaryActionLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
