import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { ROUTES } from '@/constants/routes';

const loginSchema = z.object({
  email: z.string().email('Enter a valid enterprise email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

function AiAtomLogo() {
  return (
    <div className="theme-transition relative flex h-16 w-16 items-center justify-center rounded-full border border-blue-100 bg-white shadow-lg shadow-blue-500/20 dark:border-sky-400/40 dark:bg-[#09183c] dark:shadow-blue-500/40">
      <svg viewBox="0 0 64 64" className="h-14 w-14" fill="none" aria-hidden="true">
        <defs>
          <linearGradient
            id="atomRing1"
            x1="8"
            y1="16"
            x2="56"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
          <linearGradient
            id="atomRing2"
            x1="56"
            y1="16"
            x2="8"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
        </defs>
        <ellipse
          cx="32"
          cy="32"
          rx="23"
          ry="9.5"
          transform="rotate(-32 32 32)"
          stroke="url(#atomRing1)"
          strokeWidth="2.4"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="23"
          ry="9.5"
          transform="rotate(32 32 32)"
          stroke="url(#atomRing2)"
          strokeWidth="2.4"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="9.5"
          ry="23"
          stroke="url(#atomRing1)"
          strokeOpacity="0.6"
          strokeWidth="1.8"
        />
        <circle cx="32" cy="32" r="10.5" fill="url(#atomRing1)" />
        <text
          x="32"
          y="36"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="11"
          fontWeight="800"
          fontFamily="Inter, system-ui, sans-serif"
        >
          AI
        </text>
      </svg>
    </div>
  );
}

function LoginRobotIllustration() {
  return (
    <div className="relative flex h-80 w-80 items-center justify-center sm:h-96 sm:w-96">
      {/* Ambient Radial Glow */}
      <div
        className="pointer-events-none absolute h-56 w-56 rounded-full bg-sky-300/35 blur-3xl dark:bg-blue-500/30"
        aria-hidden="true"
      />

      {/* 4 Floating Satellite Feature Cards */}
      <div
        className="animate-float-slow theme-transition absolute left-6 top-10 z-20 flex h-13 w-13 items-center justify-center rounded-2xl border border-blue-200/85 bg-white/80 text-indigo-600 shadow-md shadow-blue-500/10 backdrop-blur-md dark:border-sky-400/35 dark:bg-[#0b1f4b]/80 dark:text-sky-300 dark:shadow-blue-500/20"
        style={{ animationDelay: '0.1s' }}
      >
        <BookOpen className="h-6 w-6" />
      </div>

      <div
        className="animate-float-slow theme-transition absolute left-2 bottom-24 z-20 flex h-13 w-13 items-center justify-center rounded-2xl border border-blue-200/85 bg-white/80 text-blue-600 shadow-md shadow-blue-500/10 backdrop-blur-md dark:border-sky-400/35 dark:bg-[#0b1f4b]/80 dark:text-sky-300 dark:shadow-blue-500/20"
        style={{ animationDelay: '1.1s' }}
      >
        <ShieldCheck className="h-6 w-6" />
      </div>

      <div
        className="animate-float-slow theme-transition absolute right-6 top-12 z-20 flex h-13 w-13 items-center justify-center rounded-2xl border border-blue-200/85 bg-white/80 text-sky-600 shadow-md shadow-blue-500/10 backdrop-blur-md dark:border-sky-400/35 dark:bg-[#0b1f4b]/80 dark:text-cyan-300 dark:shadow-blue-500/20"
        style={{ animationDelay: '0.6s' }}
      >
        <Brain className="h-6 w-6" />
      </div>

      <div
        className="animate-float-slow theme-transition absolute right-4 bottom-20 z-20 flex h-13 w-13 items-center justify-center rounded-2xl border border-blue-200/85 bg-white/80 text-indigo-600 shadow-md shadow-blue-500/10 backdrop-blur-md dark:border-sky-400/35 dark:bg-[#0b1f4b]/80 dark:text-indigo-300 dark:shadow-blue-500/20"
        style={{ animationDelay: '1.5s' }}
      >
        <BarChart3 className="h-6 w-6" />
      </div>

      {/* Main 3D Robot Mascot + Pedestal SVG */}
      <svg
        viewBox="0 0 320 320"
        className="animate-float-slow relative z-10 h-full w-full drop-shadow-[0_18px_32px_rgba(37,99,235,0.22)] dark:drop-shadow-[0_18px_36px_rgba(14,165,233,0.35)]"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="loginBodyGrad"
            x1="115"
            y1="80"
            x2="215"
            y2="230"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#e2ecff" />
            <stop offset="100%" stopColor="#bfd6ff" />
          </linearGradient>
          <linearGradient
            id="loginVisorGrad"
            x1="115"
            y1="100"
            x2="205"
            y2="160"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#040b1d" />
          </linearGradient>
          <linearGradient
            id="loginBlueGrad"
            x1="110"
            y1="85"
            x2="210"
            y2="245"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient
            id="loginPedestalGrad"
            x1="70"
            y1="252"
            x2="250"
            y2="292"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient
            id="loginBeamGrad"
            x1="160"
            y1="175"
            x2="160"
            y2="262"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.32" />
          </linearGradient>
        </defs>

        {/* Orbital Ring */}
        <ellipse
          cx="160"
          cy="170"
          rx="126"
          ry="36"
          stroke="#60a5fa"
          strokeOpacity="0.4"
          strokeWidth="1.4"
        />

        {/* Hologram Light Beam */}
        <path d="M102 182 L218 182 L236 260 L84 260 Z" fill="url(#loginBeamGrad)" />

        {/* Glowing Pedestal */}
        <ellipse cx="160" cy="272" rx="92" ry="18" fill="#1e40af" fillOpacity="0.7" />
        <ellipse cx="160" cy="264" rx="84" ry="16" fill="url(#loginPedestalGrad)" />
        <ellipse
          cx="160"
          cy="262"
          rx="68"
          ry="12"
          stroke="#bae6fd"
          strokeOpacity="0.9"
          strokeWidth="2"
        />

        {/* Headband & Headphones */}
        <path
          d="M103 128 C103 86, 217 86, 217 128"
          stroke="url(#loginBlueGrad)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <rect x="92" y="116" width="16" height="32" rx="8" fill="url(#loginBlueGrad)" />
        <rect x="212" y="116" width="16" height="32" rx="8" fill="url(#loginBlueGrad)" />
        <circle cx="100" cy="132" r="5" fill="#7dd3fc" />
        <circle cx="220" cy="132" r="5" fill="#7dd3fc" />

        {/* Robot Head */}
        <rect
          x="104"
          y="92"
          width="112"
          height="84"
          rx="40"
          fill="url(#loginBodyGrad)"
          stroke="#dbeafe"
          strokeWidth="2"
        />
        {/* Dark Visor */}
        <rect x="117" y="106" width="86" height="56" rx="26" fill="url(#loginVisorGrad)" />
        {/* Happy Glowing Cyan Eyes */}
        <path
          d="M133 134 C135 125, 149 125, 151 134"
          stroke="#38bdf8"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M169 134 C171 125, 185 125, 187 134"
          stroke="#38bdf8"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Subtle Visor Smile */}
        <path
          d="M150 146 C155 151, 165 151, 170 146"
          stroke="#38bdf8"
          strokeOpacity="0.8"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Robot Torso */}
        <rect
          x="124"
          y="180"
          width="72"
          height="62"
          rx="28"
          fill="url(#loginBodyGrad)"
          stroke="#dbeafe"
          strokeWidth="2"
        />
        {/* Glowing Chest Badge Reading AI */}
        <rect x="142" y="196" width="36" height="28" rx="9" fill="url(#loginBlueGrad)" />
        <text
          x="160"
          y="215"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="14"
          fontWeight="800"
          fontFamily="Inter, system-ui, sans-serif"
        >
          AI
        </text>

        {/* Left Arm */}
        <path
          d="M124 196 C108 202, 102 216, 108 228"
          stroke="url(#loginBodyGrad)"
          strokeWidth="15"
          strokeLinecap="round"
        />
        <circle cx="108" cy="228" r="8" fill="url(#loginBlueGrad)" />

        {/* Right Arm Pointing Upward Toward Card */}
        <path
          d="M196 196 C216 190, 228 175, 234 158"
          stroke="url(#loginBodyGrad)"
          strokeWidth="15"
          strokeLinecap="round"
        />
        <circle cx="234" cy="158" r="8.5" fill="url(#loginBlueGrad)" />
      </svg>
    </div>
  );
}

export function LoginPage() {
  const [authNotice, setAuthNotice] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values) => {
    // Member 4 & Member 2: Wire POST /api/v1/auth/login when auth endpoints are implemented.
    console.info('Auth endpoint pending implementation for:', values.email);
    setAuthNotice(`Authentication endpoint pending implementation for ${values.email}.`);
  };

  return (
    <div className="theme-transition relative flex min-h-screen flex-col justify-center overflow-hidden bg-gradient-to-br from-[#f8fbff] via-[#eef5ff] to-[#e0edff] px-4 py-12 sm:px-6 lg:px-10 dark:from-[#03091a] dark:via-[#06122e] dark:to-[#081940]">
      {/* Atmospheric Wave Ribbons & Dot Grids matching Reference Images */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {/* Top-left Light / Dark Wave Ribbon */}
        <svg
          viewBox="0 0 1440 320"
          className="absolute left-0 top-0 h-56 w-full opacity-85 transition-opacity duration-500 dark:opacity-0"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="loginTopWaveLight" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.45" />
              <stop offset="60%" stopColor="#93c5fd" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,140 C190,110 290,25 490,45 C690,65 880,145 1120,0 L0,0 Z"
            fill="url(#loginTopWaveLight)"
          />
        </svg>

        <svg
          viewBox="0 0 1440 320"
          className="absolute left-0 top-0 h-56 w-full opacity-0 transition-opacity duration-500 dark:opacity-90"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="loginTopWaveDark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.36" />
              <stop offset="60%" stopColor="#1d4ed8" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#03091a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,140 C190,110 290,25 490,45 C690,65 880,145 1120,0 L0,0 Z"
            fill="url(#loginTopWaveDark)"
          />
        </svg>

        {/* Bottom Flowing Waves */}
        <svg
          viewBox="0 0 1440 280"
          className="absolute bottom-0 left-0 h-56 w-full opacity-90 transition-opacity duration-500 dark:opacity-0"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="loginBotWaveLight" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#c7d2fe" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <path
            d="M0,210 C280,140 520,250 860,185 C1120,135 1290,110 1440,65 L1440,280 L0,280 Z"
            fill="url(#loginBotWaveLight)"
          />
          <path
            d="M0,235 C340,190 700,265 1040,195 C1240,155 1350,140 1440,115 L1440,280 L0,280 Z"
            fill="#bfdbfe"
            fillOpacity="0.45"
          />
        </svg>

        <svg
          viewBox="0 0 1440 280"
          className="absolute bottom-0 left-0 h-56 w-full opacity-0 transition-opacity duration-500 dark:opacity-100"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="loginBotWaveDark" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.28" />
              <stop offset="50%" stopColor="#2563eb" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          <path
            d="M0,210 C280,140 520,250 860,185 C1120,135 1290,110 1440,65 L1440,280 L0,280 Z"
            fill="url(#loginBotWaveDark)"
          />
          <path
            d="M0,235 C340,190 700,265 1040,195 C1240,155 1350,140 1440,115 L1440,280 L0,280 Z"
            fill="#0ea5e9"
            fillOpacity="0.16"
          />
        </svg>

        {/* Subtle Side Dot Grids */}
        <div
          className="absolute right-10 top-1/2 hidden h-32 w-24 -translate-y-1/2 text-blue-500/25 md:block dark:text-sky-400/25"
          style={{
            backgroundImage: 'radial-gradient(currentColor 1.5px, transparent 1.5px)',
            backgroundSize: '12px 12px',
          }}
        />
        <div
          className="absolute left-8 top-24 hidden h-24 w-24 text-blue-500/20 md:block dark:text-sky-400/20"
          style={{
            backgroundImage: 'radial-gradient(currentColor 1.5px, transparent 1.5px)',
            backgroundSize: '12px 12px',
          }}
        />
      </div>

      {/* Top-Right Tagline */}
      <div className="pointer-events-none relative z-10 mx-auto mb-6 flex w-full max-w-6xl justify-end lg:mb-0 lg:pr-4">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Smarter Knowledge.
          </p>
          <p className="text-sm font-bold text-blue-600 dark:text-sky-400">Stronger Decisions.</p>
          <div className="ml-auto mt-1.5 h-0.5 w-8 rounded-full bg-blue-600 dark:bg-sky-400" />
        </div>
      </div>

      {/* Center Stage: Left Robot Scene + Centered/Right Sign In Card */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-8 lg:flex-row lg:gap-12">
        {/* Left AI Robot Illustration */}
        <div className="hidden shrink-0 lg:block">
          <LoginRobotIllustration />
        </div>

        {/* Sign In Card */}
        <div className="relative mt-6 w-full max-w-[420px] lg:mt-0">
          {/* Overlapping Top AI Atom Emblem */}
          <div className="absolute -top-8 left-1/2 z-20 -translate-x-1/2">
            <AiAtomLogo />
          </div>

          <div className="theme-transition rounded-3xl border border-white/90 bg-white/88 px-6 pb-7 pt-12 shadow-[0_24px_60px_-15px_rgba(37,99,235,0.2)] backdrop-blur-xl sm:px-8 dark:border-blue-400/45 dark:bg-gradient-to-b dark:from-[#0a183b]/90 dark:via-[#081330]/92 dark:to-[#061028]/95 dark:shadow-[0_0_55px_-10px_rgba(59,130,246,0.45)]">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Sign in to <span className="text-blue-600 dark:text-sky-400">Enterprise AI</span>
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Authentication UI shell (awaiting Member 4 auth API integration).
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Mail className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
                  <span>Work Email</span>
                </label>
                <input
                  id="email"
                  type="email"
                  {...register('email')}
                  className="theme-transition w-full rounded-xl border border-slate-200/90 bg-slate-50/85 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-sky-400/25 dark:bg-[#0b1b42]/80 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400 dark:focus:bg-[#0e2252]"
                  placeholder="name@company.com"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-rose-400">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" />
                  <span>Password</span>
                </label>
                <input
                  id="password"
                  type="password"
                  {...register('password')}
                  className="theme-transition w-full rounded-xl border border-slate-200/90 bg-slate-50/85 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-sky-400/25 dark:bg-[#0b1b42]/80 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400 dark:focus:bg-[#0e2252]"
                  placeholder="••••••••"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600 dark:text-rose-400">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="theme-transition mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/30 hover:from-sky-400 hover:via-blue-500 hover:to-violet-500 disabled:opacity-60"
              >
                <span>Sign In</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {authNotice && (
              <p className="mt-3 rounded-xl border border-blue-200/80 bg-blue-50/80 px-3 py-2 text-center text-xs text-blue-700 dark:border-sky-400/25 dark:bg-[#0d1f47]/80 dark:text-sky-300">
                {authNotice}
              </p>
            )}

            {/* Divider */}
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-sky-400/20" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                OR
              </span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-sky-400/20" />
            </div>

            <div className="text-center">
              <Link
                to={ROUTES.HOME}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Return to Platform Overview</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
