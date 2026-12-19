import { BookOpen, Bot, Database, FileText, GitBranch, Globe, Hash, HardDrive } from 'lucide-react';
import { CubeLogo } from '@/components/brand/CubeLogo';

const FLOATING_NODES = [
  {
    id: 'notion',
    label: 'Notion',
    icon: BookOpen,
    accent: 'text-[var(--text-05)]',
    dotColor: 'bg-[var(--theme-primary-05)]',
    posClass: 'left-[14%] top-[24%]',
    delay: '0s',
  },
  {
    id: 'slack',
    label: 'Slack',
    icon: Hash,
    accent: 'text-emerald-500',
    dotColor: 'bg-emerald-500',
    posClass: 'left-[48%] top-[10%]',
    delay: '0.6s',
  },
  {
    id: 'agents',
    label: 'AI Agents',
    icon: Bot,
    accent: 'text-[var(--theme-primary-05)]',
    dotColor: 'bg-[var(--theme-primary-05)]',
    posClass: 'right-[14%] top-[19%]',
    delay: '1.1s',
  },
  {
    id: 'drive',
    label: 'Google Drive',
    icon: HardDrive,
    accent: 'text-amber-500',
    dotColor: 'bg-[var(--theme-primary-05)]',
    posClass: 'right-[6%] top-[43%]',
    delay: '0.4s',
  },
  {
    id: 'github',
    label: 'GitHub',
    icon: GitBranch,
    accent: 'text-[var(--text-05)]',
    dotColor: 'bg-emerald-500',
    posClass: 'right-[19%] bottom-[17%]',
    delay: '1.4s',
  },
  {
    id: 'web',
    label: 'Web Sync',
    icon: Globe,
    accent: 'text-indigo-400',
    dotColor: 'bg-indigo-400',
    posClass: 'left-[42%] bottom-[12%]',
    delay: '0.8s',
  },
  {
    id: 'docs',
    label: 'Docs & PDFs',
    icon: FileText,
    accent: 'text-rose-500',
    dotColor: 'bg-[var(--theme-primary-05)]',
    posClass: 'left-[13%] bottom-[21%]',
    delay: '1.7s',
  },
  {
    id: 'pgvector',
    label: 'pgvector',
    icon: Database,
    accent: 'text-[var(--theme-primary-05)]',
    dotColor: 'bg-emerald-500',
    posClass: 'left-[4%] top-[46%]',
    delay: '0.2s',
  },
];

export function IsometricConnectorHub() {
  return (
    <div className="bg-square-grid theme-transition relative h-[360px] w-full overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] shadow-[var(--shadow-box-01)] sm:h-[420px]">
      {/* Subtle CUBE Indigo center glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/12 blur-3xl dark:bg-indigo-500/16"
        aria-hidden="true"
      />

      {/* Isometric Platform Ring SVG */}
      <svg
        viewBox="0 0 560 400"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cubeSlabTopLight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4f4f5" />
            <stop offset="100%" stopColor="#e4e4e7" />
          </linearGradient>
          <linearGradient id="cubeSlabTopDark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1e1e24" />
            <stop offset="100%" stopColor="#141418" />
          </linearGradient>
          <linearGradient id="cubeSlabEdge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Left Isometric Arc Platform - Light */}
        <g className="dark:hidden">
          <polygon
            points="95,215 170,155 280,155 250,185 175,185 145,220 205,275 140,280"
            fill="url(#cubeSlabTopLight)"
            stroke="#d4d4d8"
            strokeWidth="1.5"
          />
          <polygon
            points="95,215 140,280 140,296 95,231"
            fill="#d4d4d8"
            stroke="#c4c4cc"
            strokeWidth="1"
          />
          <polygon
            points="140,280 205,275 205,291 140,296"
            fill="#e4e4e7"
            stroke="#c4c4cc"
            strokeWidth="1"
          />
        </g>

        {/* Left Isometric Arc Platform - Dark */}
        <g className="hidden dark:block">
          <polygon
            points="95,215 170,155 280,155 250,185 175,185 145,220 205,275 140,280"
            fill="url(#cubeSlabTopDark)"
            stroke="#2e2e38"
            strokeWidth="1.5"
          />
          <polygon
            points="95,215 140,280 140,296 95,231"
            fill="#0d0d11"
            stroke="#24242c"
            strokeWidth="1"
          />
          <polygon
            points="140,280 205,275 205,291 140,296"
            fill="#141419"
            stroke="#24242c"
            strokeWidth="1"
          />
        </g>

        {/* Right Isometric Arc Platform - Light */}
        <g className="dark:hidden">
          <polygon
            points="355,140 435,170 465,245 365,295 275,280 305,250 375,255 415,215 390,175 330,165"
            fill="url(#cubeSlabTopLight)"
            stroke="#d4d4d8"
            strokeWidth="1.5"
          />
          <polygon
            points="275,280 365,295 365,311 275,296"
            fill="#d4d4d8"
            stroke="#c4c4cc"
            strokeWidth="1"
          />
          <polygon
            points="365,295 465,245 465,261 365,311"
            fill="#e4e4e7"
            stroke="#c4c4cc"
            strokeWidth="1"
          />
        </g>

        {/* Right Isometric Arc Platform - Dark */}
        <g className="hidden dark:block">
          <polygon
            points="355,140 435,170 465,245 365,295 275,280 305,250 375,255 415,215 390,175 330,165"
            fill="url(#cubeSlabTopDark)"
            stroke="#2e2e38"
            strokeWidth="1.5"
          />
          <polygon
            points="275,280 365,295 365,311 275,296"
            fill="#0d0d11"
            stroke="#24242c"
            strokeWidth="1"
          />
          <polygon
            points="365,295 465,245 465,261 365,311"
            fill="#141419"
            stroke="#24242c"
            strokeWidth="1"
          />
        </g>

        {/* Connecting circuit ring */}
        <ellipse
          cx="280"
          cy="218"
          rx="145"
          ry="74"
          stroke="url(#cubeSlabEdge)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
      </svg>

      {/* Center CUBE Core Emblem */}
      <div className="absolute top-1/2 left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
        <div className="flex h-13 w-13 items-center justify-center rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] shadow-[var(--shadow-box-01)] dark:bg-[var(--background-tint-02)]">
          <CubeLogo size="md" />
        </div>
      </div>

      {/* Floating Connector Tiles */}
      {FLOATING_NODES.map((node) => {
        const Icon = node.icon;
        return (
          <div
            key={node.id}
            style={{ animationDelay: node.delay }}
            className={`animate-float-slow absolute z-20 flex flex-col items-center ${node.posClass}`}
          >
            <div
              title={node.label}
              className="theme-transition group flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] shadow-[var(--shadow-box-01)] hover:scale-105 hover:border-[var(--theme-primary-05)] sm:h-13 sm:w-13 dark:bg-[var(--background-tint-02)]"
            >
              <Icon className={`h-5 w-5 ${node.accent}`} />
            </div>
            <div className="mt-1 flex flex-col items-center">
              <span className="h-3 w-px border-l border-dashed border-[var(--border-02)]" />
              <span className={`h-1.5 w-1.5 rounded-full ${node.dotColor} opacity-80`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
