import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CubeLogo } from '@/components/brand/CubeLogo';
import { ROUTES } from '@/constants/routes';
import { useAppStore } from '@/store/useAppStore';

export function AuthFlowContainer({ authState = 'login', children }) {
  const { theme, toggleTheme } = useAppStore();

  return (
    <div className="theme-transition relative flex min-h-screen flex-col items-center justify-center bg-[var(--background-tint-01)] px-4 py-12 text-[var(--text-04)]">
      {/* Minimal Top Bar */}
      <div className="fixed inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-4 sm:px-6">
        <Link
          to={ROUTES.HOME}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-1.5 text-xs font-medium text-[var(--text-03)] transition hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>CUBE Home</span>
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] transition hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Centered Onyx-Style Auth Card */}
      <div className="animate-fade-slide-up w-full max-w-[420px] rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-7 shadow-[var(--shadow-box-02)]">
        <div className="mb-4 flex items-center justify-between">
          <CubeLogo size="lg" />
        </div>
        <div className="w-full">{children}</div>
      </div>

      {/* Below-Card Footer Switcher */}
      {authState === 'login' && (
        <p className="mt-6 text-center text-sm text-[var(--text-03)]">
          New to CUBE?{' '}
          <Link
            to={ROUTES.AUTH_SIGNUP}
            className="font-semibold text-[var(--text-05)] underline decoration-[var(--border-03)] underline-offset-4 hover:text-[var(--theme-primary-05)]"
          >
            Create an account
          </Link>
        </p>
      )}

      {authState === 'signup' && (
        <p className="mt-6 text-center text-sm text-[var(--text-03)]">
          Already have an account?{' '}
          <Link
            to={ROUTES.LOGIN}
            className="font-semibold text-[var(--text-05)] underline decoration-[var(--border-03)] underline-offset-4 hover:text-[var(--theme-primary-05)]"
          >
            Sign in
          </Link>
        </p>
      )}

      {authState === 'forgot' && (
        <p className="mt-6 text-center text-sm text-[var(--text-03)]">
          Remembered your password?{' '}
          <Link
            to={ROUTES.LOGIN}
            className="font-semibold text-[var(--text-05)] underline decoration-[var(--border-03)] underline-offset-4 hover:text-[var(--theme-primary-05)]"
          >
            Back to sign in
          </Link>
        </p>
      )}
    </div>
  );
}
