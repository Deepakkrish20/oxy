import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AuthFlowContainer } from '@/components/auth/AuthFlowContainer';
import { ROUTES } from '@/constants/routes';
import { saveAuthTokens } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { useAppStore } from '@/store/useAppStore';

const signupSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid enterprise email address'),
    organizationName: z.string().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function SignupPage() {
  const navigate = useNavigate();
  const { setCurrentUser } = useAppStore();
  const [showPassword, setShowPassword] = useState(false);
  const [signupError, setSignupError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (values) => {
    setSignupError('');
    try {
      const payload = {
        full_name: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      };
      if (values.organizationName?.trim()) {
        payload.organization_name = values.organizationName.trim();
      }
      const res = await authService.register(payload);
      const data = res?.data;
      if (data?.access_token) {
        saveAuthTokens(data.access_token, data.refresh_token);
        setCurrentUser(data.user);
        navigate(ROUTES.CHAT);
      }
    } catch (error) {
      setSignupError(error?.message || 'Unable to create account.');
    }
  };

  return (
    <AuthFlowContainer authState="signup">
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
          Create your CUBE account
        </h1>
        <p className="mt-1 text-xs text-[var(--text-03)]">
          The first registered user in a workspace becomes administrator.
        </p>
      </div>

      {signupError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-500 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{signupError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        <div>
          <label
            htmlFor="signup-name"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            {...register('fullName')}
            className="cube-input py-2.5 text-sm"
            placeholder="Alex Morgan"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-rose-500">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
          >
            Work Email
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="cube-input py-2.5 text-sm"
            placeholder="email@yourcompany.com"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
        </div>

        <div>
          <label
            htmlFor="signup-org"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
          >
            Organization Name{' '}
            <span className="font-normal text-[var(--text-02)]">
              (optional — joins default if blank)
            </span>
          </label>
          <input
            id="signup-org"
            type="text"
            {...register('organizationName')}
            className="cube-input py-2.5 text-sm"
            placeholder="Acme AI Team"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('password')}
              className="cube-input py-2.5 pr-10 text-sm"
              placeholder="At least 8 characters"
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

        <div>
          <label
            htmlFor="signup-confirm-password"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
          >
            Confirm Password
          </label>
          <input
            id="signup-confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            {...register('confirmPassword')}
            className="cube-input py-2.5 text-sm"
            placeholder="Re-enter password"
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-500">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="cube-btn-primary mt-1 w-full py-2.5 text-sm"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>Create Account</span>
        </button>
      </form>
    </AuthFlowContainer>
  );
}
