import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AuthFlowContainer } from '@/components/auth/AuthFlowContainer';
import { ROUTES } from '@/constants/routes';
import { clearAuthTokens, saveAuthTokens } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';

const loginSchema = z.object({
  email: z.string().email('Enter a valid enterprise email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const navigate = useNavigate();
  const { setCurrentUser } = useAppStore();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [devLoading, setDevLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values) => {
    setAuthError('');
    try {
      const res = await authService.login({
        email: values.email.trim(),
        password: values.password,
      });
      const data = res?.data;
      if (data?.access_token) {
        saveAuthTokens(data.access_token, data.refresh_token);
        setCurrentUser(data.user);
        navigate(ROUTES.CHAT);
      }
    } catch (error) {
      setAuthError(error?.message || 'Unable to sign in. Please verify your credentials.');
    }
  };

  const handleEnterDevWorkspace = async () => {
    setAuthError('');
    setDevLoading(true);
    clearAuthTokens();
    try {
      const meRes = await authService.getMe();
      if (meRes?.data) {
        setCurrentUser(meRes.data);
        navigate(ROUTES.CHAT);
        return;
      }
    } catch {
      setAuthError(
        'Unauthenticated dev mode is disabled on the backend. Please sign in or create an account.'
      );
    } finally {
      setDevLoading(false);
    }
  };

  return (
    <AuthFlowContainer authState="login">
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">Welcome to CUBE</h1>
        <p className="mt-1 text-xs text-[var(--text-03)]">
          Sign in to access your enterprise knowledge and AI workspace
        </p>
      </div>

      {authError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-500 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="cube-input py-2.5 text-sm"
            placeholder="email@yourcompany.com"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="text-xs font-semibold text-[var(--text-04)]">
              Password
            </label>
            <Link
              to={ROUTES.AUTH_FORGOT_PASSWORD}
              className="text-[11px] font-medium text-[var(--text-03)] hover:text-[var(--theme-primary-05)]"
            >
              Forgot password?
            </Link>
          </div>

          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              className="cube-input py-2.5 pr-10 text-sm"
              placeholder="••••••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1 text-xs text-rose-500">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="cube-btn-primary mt-1 w-full py-2.5 text-sm"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>Sign In</span>
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[var(--border-01)]" />
        <span className="text-[11px] font-medium tracking-wider text-[var(--text-02)] uppercase">
          or
        </span>
        <div className="h-px flex-1 bg-[var(--border-01)]" />
      </div>

      <button
        type="button"
        disabled={devLoading}
        onClick={handleEnterDevWorkspace}
        className="cube-btn-secondary w-full justify-between px-3.5 py-2.5 text-xs"
      >
        <span className="inline-flex items-center gap-2">
          {devLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--theme-primary-05)]" />
          ) : (
            <KeyRound className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
          )}
          <span>Continue in Local Dev Workspace</span>
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-[var(--text-02)]" />
      </button>
    </AuthFlowContainer>
  );
}
