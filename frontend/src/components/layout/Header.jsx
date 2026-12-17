import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';
import { useAppStore } from '@/store/useAppStore';
import { ENV } from '@/utils/env';

export function Header() {
  const { sidebarOpen, toggleSidebar, setMobileMenuOpen } = useAppStore();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={toggleSidebar}
          className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:inline-flex"
          aria-label="Toggle sidebar"
        >
          {sidebarOpen ? (
            <PanelLeftClose className="h-5 w-5" />
          ) : (
            <PanelLeftOpen className="h-5 w-5" />
          )}
        </button>

        <h1 className="text-sm font-semibold text-slate-900 sm:text-base">{ENV.APP_NAME}</h1>
      </div>

      <div className="flex items-center gap-3">
        <span className="hidden rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 sm:inline-block">
          Foundation v0.1
        </span>
        <Link
          to={ROUTES.LOGIN}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Sign In
        </Link>
      </div>
    </header>
  );
}
