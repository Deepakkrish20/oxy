import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-[var(--theme-primary-05)]">
        404 • Route Not Found
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-05)]">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-03)]">
        The requested route does not exist in this CUBE workspace.
      </p>
      <Link to={ROUTES.OVERVIEW} className="onyx-btn-primary mt-6">
        Back to Overview
      </Link>
    </div>
  );
}
