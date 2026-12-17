import { useId, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Check,
  FileText,
  History,
  Lock,
  PlayCircle,
  Settings,
  ShieldCheck,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';

function SecurityShieldGraphic({ compact = false }) {
  const uid = useId().replace(/:/g, '');
  const shieldGrad = `shieldGrad-${uid}`;
  const shieldInner = `shieldInner-${uid}`;
  const pedestalTop = `pedestalTop-${uid}`;
  const pedestalBase = `pedestalBase-${uid}`;
  const beamGrad = `beamGrad-${uid}`;

  return (
    <div
      className={`relative flex items-center justify-center ${
        compact ? 'h-40 w-56 sm:h-44 sm:w-64' : 'h-48 w-64 sm:h-52 sm:w-72'
      }`}
    >
      {/* Ambient Radial Glow */}
      <div
        className="pointer-events-none absolute h-36 w-36 rounded-full bg-blue-400/25 blur-2xl dark:bg-blue-500/30"
        aria-hidden="true"
      />

      {/* Floating Frosted Glass Satellite Tiles */}
      <div
        className="animate-float-slow theme-transition absolute left-2 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200/80 bg-white/75 text-blue-600 shadow-sm backdrop-blur-md dark:border-sky-400/30 dark:bg-[#0e2352]/80 dark:text-sky-300"
        style={{ animationDelay: '0.2s' }}
      >
        <User className="h-4.5 w-4.5" />
      </div>

      <div
        className="animate-float-slow theme-transition absolute bottom-9 left-0 z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200/80 bg-white/75 text-blue-600 shadow-sm backdrop-blur-md dark:border-sky-400/30 dark:bg-[#0e2352]/80 dark:text-sky-300"
        style={{ animationDelay: '1.1s' }}
      >
        <Users className="h-4 w-4" />
      </div>

      <div
        className="animate-float-slow theme-transition absolute right-2 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200/80 bg-white/75 text-blue-600 shadow-sm backdrop-blur-md dark:border-sky-400/30 dark:bg-[#0e2352]/80 dark:text-sky-300"
        style={{ animationDelay: '0.7s' }}
      >
        <Users className="h-4.5 w-4.5" />
      </div>

      <div
        className="animate-float-slow theme-transition absolute bottom-8 right-1 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200/80 bg-white/75 text-blue-600 shadow-sm backdrop-blur-md dark:border-sky-400/30 dark:bg-[#0e2352]/80 dark:text-sky-300"
        style={{ animationDelay: '1.6s' }}
      >
        <Settings className="h-4.5 w-4.5" />
      </div>

      {/* Layered 3D Shield + Glowing Pedestal SVG */}
      <svg
        viewBox="0 0 260 220"
        className="relative z-10 h-full w-full drop-shadow-[0_14px_26px_rgba(37,99,235,0.22)] dark:drop-shadow-[0_14px_30px_rgba(14,165,233,0.32)]"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={beamGrad}
            x1="130"
            y1="55"
            x2="130"
            y2="175"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.28" />
          </linearGradient>
          <linearGradient
            id={pedestalTop}
            x1="65"
            y1="158"
            x2="195"
            y2="178"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="50%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <linearGradient
            id={pedestalBase}
            x1="55"
            y1="170"
            x2="205"
            y2="198"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="50%" stopColor="#1e40af" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient
            id={shieldGrad}
            x1="85"
            y1="30"
            x2="175"
            y2="145"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="50%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient
            id={shieldInner}
            x1="95"
            y1="42"
            x2="165"
            y2="132"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#1e40af" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Orbital Rings */}
        <ellipse
          cx="130"
          cy="115"
          rx="96"
          ry="28"
          stroke="#60a5fa"
          strokeOpacity="0.35"
          strokeWidth="1.3"
        />
        <ellipse
          cx="130"
          cy="176"
          rx="94"
          ry="21"
          stroke="#38bdf8"
          strokeOpacity="0.3"
          strokeWidth="1.2"
        />

        {/* Subtle Light Beam */}
        <path d="M84 85 L176 85 L192 172 L68 172 Z" fill={`url(#${beamGrad})`} />

        {/* 3D Pedestal Base */}
        <ellipse
          cx="130"
          cy="182"
          rx="74"
          ry="16"
          fill={`url(#${pedestalBase})`}
          fillOpacity="0.92"
        />
        <ellipse cx="130" cy="173" rx="66" ry="14" fill="#1e3a8a" fillOpacity="0.88" />
        <ellipse cx="130" cy="167" rx="60" ry="12.5" fill={`url(#${pedestalTop})`} />
        <ellipse
          cx="130"
          cy="166"
          rx="48"
          ry="9.5"
          stroke="#bae6fd"
          strokeOpacity="0.85"
          strokeWidth="1.5"
        />

        {/* Main 3D Security Shield */}
        <path
          d="M130 28 L178 46 V92 C178 122 157 143 130 154 C103 143 82 122 82 92 V46 L130 28 Z"
          fill={`url(#${shieldGrad})`}
          stroke="#bae6fd"
          strokeOpacity="0.7"
          strokeWidth="1.8"
        />
        <path
          d="M130 37 L169 52 V91 C169 116 151 134 130 144 C109 134 91 116 91 91 V52 L130 37 Z"
          fill={`url(#${shieldInner})`}
        />

        {/* Crisp Padlock inside Shield */}
        <path
          d="M119 83 V74 C119 67.5 123.8 63 130 63 C136.2 63 141 67.5 141 74 V83"
          stroke="#ffffff"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <rect x="113" y="81" width="34" height="27" rx="6" fill="#ffffff" />
        <circle cx="130" cy="92.5" r="3" fill="#2563eb" />
        <rect x="128.6" y="94" width="2.8" height="6.5" rx="1.4" fill="#2563eb" />
      </svg>
    </div>
  );
}

const ADMIN_STATS = [
  {
    key: 'users',
    value: '248',
    label: 'Total Users',
    trend: '12%',
    icon: Users,
    cardClass: 'border-blue-200/75 bg-white/92 dark:border-sky-400/20 dark:bg-[#081533]/88',
    iconClass: 'bg-blue-50 text-blue-600 dark:bg-blue-500/18 dark:text-sky-400',
  },
  {
    key: 'roles',
    value: '12',
    label: 'Roles',
    trend: '8%',
    icon: ShieldCheck,
    cardClass:
      'border-indigo-200/75 bg-gradient-to-br from-white/95 to-indigo-50/55 dark:border-indigo-400/20 dark:bg-gradient-to-br dark:from-[#0b1536]/90 dark:to-[#131a45]/85',
    iconClass: 'bg-indigo-100/90 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300',
  },
  {
    key: 'permissions',
    value: '36',
    label: 'Permissions',
    trend: '15%',
    icon: Lock,
    cardClass:
      'border-emerald-200/75 bg-gradient-to-br from-white/95 to-emerald-50/55 dark:border-emerald-400/20 dark:bg-gradient-to-br dark:from-[#071b2a]/90 dark:to-[#0a2934]/85',
    iconClass: 'bg-emerald-100/90 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
];

const QUICK_ACTIONS = [
  {
    key: 'users',
    label: 'Manage Users',
    icon: UserPlus,
    iconWrap: 'bg-blue-50 text-blue-600 dark:bg-blue-500/18 dark:text-sky-400',
    description:
      'Manage organization members, tenant assignments, and active accounts (Member 4 RBAC module).',
  },
  {
    key: 'roles',
    label: 'Manage Roles',
    icon: ShieldCheck,
    iconWrap: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/18 dark:text-indigo-300',
    description:
      'Configure role definitions (Admin, Editor, Viewer) mapped to TenantContext roles.',
  },
  {
    key: 'permissions',
    label: 'Set Permissions',
    icon: Lock,
    iconWrap: 'bg-sky-50 text-sky-600 dark:bg-sky-500/18 dark:text-sky-300',
    description: 'Define granular document, knowledge base, and agent access policies per tenant.',
  },
  {
    key: 'audit',
    label: 'View Audit Logs',
    icon: History,
    iconWrap: 'bg-blue-50 text-blue-600 dark:bg-blue-500/18 dark:text-sky-400',
    description:
      'Inspect organization security events, request IDs (X-Request-ID), and RBAC changes.',
  },
];

export function AdminPage() {
  const [selectedAction, setSelectedAction] = useState(null);

  return (
    <div className="space-y-5">
      {/* Top Admin & Access Control Hero Banner */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/75 bg-gradient-to-br from-[#f8fbff] via-[#eef4ff] to-[#dceaff] p-5 shadow-sm sm:p-7 dark:border-sky-400/20 dark:bg-gradient-to-br dark:from-[#07122a] dark:via-[#0a1a3d] dark:to-[#0f2759] dark:shadow-xl dark:shadow-black/35">
        {/* Decorative Hero Waves */}
        <svg
          viewBox="0 0 1100 220"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-75 transition-opacity duration-500 dark:opacity-0"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M360,220 C560,150 720,40 940,65 C1020,75 1065,45 1100,25 L1100,220 Z"
            fill="#bfdbfe"
            fillOpacity="0.35"
          />
          <path
            d="M520,220 C700,170 840,95 1100,115 L1100,220 Z"
            fill="#93c5fd"
            fillOpacity="0.28"
          />
        </svg>

        <svg
          viewBox="0 0 1100 220"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 dark:opacity-90"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M360,220 C560,150 720,40 940,65 C1020,75 1065,45 1100,25 L1100,220 Z"
            fill="#1d4ed8"
            fillOpacity="0.2"
          />
          <path
            d="M520,220 C700,170 840,95 1100,115 L1100,220 Z"
            fill="#2563eb"
            fillOpacity="0.18"
          />
        </svg>

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          {/* Left Shield Badge & Copy */}
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30">
              <div className="relative flex items-center justify-center">
                <ShieldCheck className="h-7 w-7" />
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                Admin &amp; Access Control
              </h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                Manage organization users, roles, permissions, and security audit logs.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Foundation Shell Ready
                </span>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <code className="rounded-md border border-slate-200/80 bg-white/85 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700 dark:border-sky-400/20 dark:bg-[#0d1f47]/80 dark:text-slate-200">
                  src/features/
                </code>
              </div>
            </div>
          </div>

          {/* Right Owner Pill + Hero Shield Graphic */}
          <div className="flex flex-col items-end gap-1">
            <div className="theme-transition inline-flex items-center gap-2 rounded-full border border-blue-200/85 bg-white/85 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-md dark:border-sky-400/25 dark:bg-[#0c1d44]/85 dark:text-slate-200">
              <span>Module Owner: Member 2 (UI) + Member 4 (RBAC &amp; Security)</span>
            </div>
            <div className="hidden md:block">
              <SecurityShieldGraphic compact />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Statistics Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ADMIN_STATS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.key}
              className={`theme-transition flex items-center justify-between rounded-2xl border p-4 shadow-xs backdrop-blur-xl sm:p-5 dark:shadow-lg dark:shadow-black/30 ${stat.cardClass}`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.iconClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {stat.label}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                <ArrowUp className="h-3 w-3" />
                {stat.trend}
              </span>
            </div>
          );
        })}

        {/* Card 4: 98.7% System Security with sparkline */}
        <div className="theme-transition flex items-center justify-between rounded-2xl border border-rose-200/75 bg-gradient-to-br from-white/95 to-rose-50/55 p-4 shadow-xs backdrop-blur-xl sm:p-5 dark:border-rose-400/20 dark:bg-gradient-to-br dark:from-[#181330]/90 dark:to-[#1a183b]/85 dark:shadow-lg dark:shadow-black/30">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100/90 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">
                98.7%
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                System Security
              </p>
            </div>
          </div>

          <svg
            viewBox="0 0 84 36"
            className="h-9 w-20 shrink-0 text-blue-600 dark:text-sky-400"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 30 C 16 28, 22 18, 34 20 C 46 22, 52 10, 64 13 C 72 15, 76 7, 80 5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="80" cy="5" r="2.8" fill="currentColor" />
          </svg>
        </div>
      </section>

      {/* Bottom Two-Column Section: Quick Actions + Secure & Control Your Enterprise */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Quick Actions 2x2 Grid */}
        <div className="theme-transition flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white/90 p-5 shadow-sm backdrop-blur-xl sm:p-6 lg:col-span-6 dark:border-sky-400/20 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Zap className="h-5 w-5 text-blue-600 dark:text-sky-400" />
                <h3 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  Quick Actions
                </h3>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedAction({
                    label: 'RBAC Overview',
                    description:
                      'Role-based access control and security audit endpoints are owned by Member 4 in backend/app/services/auth/.',
                  })
                }
                className="theme-transition inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/70 dark:border-sky-400/25 dark:bg-[#0d1f47]/85 dark:text-slate-200 dark:hover:border-sky-400/50 dark:hover:bg-[#13295c]"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.key}
                    type="button"
                    onClick={() => setSelectedAction(action)}
                    className="theme-transition group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/75 px-3.5 py-3.5 text-left hover:border-blue-300 hover:bg-blue-50/60 dark:border-sky-400/20 dark:bg-[#0c1d44]/75 dark:hover:border-sky-400/45 dark:hover:bg-[#13295c]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${action.iconWrap}`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <span className="text-xs font-semibold text-slate-800 sm:text-sm dark:text-slate-100">
                        {action.label}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 dark:text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>

          {selectedAction && (
            <div className="theme-transition mt-4 flex items-start justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/70 p-3 text-xs text-slate-700 dark:border-sky-400/25 dark:bg-[#0d1f47]/90 dark:text-slate-300">
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {selectedAction.label}
                </p>
                <p className="mt-0.5 leading-relaxed">{selectedAction.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAction(null)}
                aria-label="Dismiss quick action details"
                className="rounded-md p-1 text-slate-500 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Secure & Control Your Enterprise Card */}
        <div className="theme-transition relative overflow-hidden rounded-2xl border border-slate-200/85 bg-gradient-to-br from-[#f8fbff]/95 via-[#f1f6ff]/90 to-[#e6f0ff]/90 p-5 shadow-sm backdrop-blur-xl sm:p-6 lg:col-span-6 dark:border-sky-400/20 dark:bg-gradient-to-br dark:from-[#07122a]/92 dark:via-[#0a1a3d]/92 dark:to-[#0f2554]/90 dark:shadow-xl dark:shadow-black/35">
          <div className="relative z-10 flex h-full flex-col items-center justify-between gap-5 sm:flex-row">
            {/* Left Shield Graphic */}
            <div className="flex shrink-0 items-center justify-center">
              <SecurityShieldGraphic />
            </div>

            {/* Right Text & Learn More Button */}
            <div className="text-center sm:text-left">
              <h3 className="text-xl font-bold leading-snug tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                Secure &amp; Control
                <span className="block text-blue-600 dark:text-sky-400">Your Enterprise</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                Manage access, ensure security, and control permissions with enterprise-grade RBAC.
              </p>

              <button
                type="button"
                onClick={() =>
                  setSelectedAction({
                    label: 'Enterprise-Grade RBAC',
                    description:
                      'All APIs enforce organization-scoped isolation via TenantContext and TenantScopedRepository.',
                  })
                }
                className="theme-transition mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-500 to-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-600 sm:text-sm dark:border dark:border-sky-400/35 dark:bg-none dark:bg-[#0d1f47]/85 dark:text-slate-100 dark:shadow-none dark:hover:border-sky-400/60 dark:hover:bg-[#13295c]"
              >
                <PlayCircle className="h-4 w-4" />
                <span>Learn More</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
