import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthFlowContainer } from '@/components/auth/AuthFlowContainer';

const forgotSchema = z.object({
  email: z.string().email('Enter a valid enterprise email address'),
});

export function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values) => {
    setSubmittedEmail(values.email);
  };

  return (
    <AuthFlowContainer authState="forgot">
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
          Reset your password
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-03)]">
          Enter the email associated with your CUBE account to receive reset instructions.
        </p>
      </div>

      {submittedEmail ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-600 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            If an account exists for <strong>{submittedEmail}</strong>, reset instructions will be
            sent when email delivery is configured (Module 4 auth suite).
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-04)]"
            >
              Work Email
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="cube-input py-2.5 text-sm"
              placeholder="email@yourcompany.com"
            />
            {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="cube-btn-primary w-full py-2.5 text-sm"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>Send Reset Link</span>
          </button>
        </form>
      )}
    </AuthFlowContainer>
  );
}
