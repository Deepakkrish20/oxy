import { Outlet } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';

export function AppLayout() {
  return (
    <div className="theme-transition relative flex min-h-screen overflow-hidden bg-gradient-to-br from-[#f6f9ff] via-[#f1f6ff] to-[#e9f1ff] text-slate-900 dark:from-[#040a17] dark:via-[#071226] dark:to-[#081733] dark:text-slate-100">
      {/* Ambient background glow & layered waves matching reference themes */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {/* Top ambient radial highlights */}
        <div className="absolute -top-32 right-10 h-96 w-96 rounded-full bg-blue-300/20 blur-3xl transition-opacity duration-500 dark:bg-blue-600/15" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-indigo-200/25 blur-3xl transition-opacity duration-500 dark:bg-indigo-600/15" />

        {/* Light mode bottom translucent waves */}
        <svg
          viewBox="0 0 1440 260"
          className="absolute bottom-0 left-0 h-44 w-full opacity-90 transition-opacity duration-500 sm:h-56 dark:opacity-0"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="bgWaveLight1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#dbeafe" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#bfdbfe" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.5" />
            </linearGradient>
            <linearGradient id="bgWaveLight2" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e0e7ff" stopOpacity="0.4" />
              <stop offset="60%" stopColor="#c7d2fe" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path
            d="M0,190 C280,120 520,235 860,165 C1120,110 1300,155 1440,115 L1440,260 L0,260 Z"
            fill="url(#bgWaveLight1)"
          />
          <path
            d="M0,220 C360,165 690,255 1040,185 C1240,145 1350,185 1440,160 L1440,260 L0,260 Z"
            fill="url(#bgWaveLight2)"
          />
        </svg>

        {/* Dark mode bottom glowing cobalt waves */}
        <svg
          viewBox="0 0 1440 260"
          className="absolute bottom-0 left-0 h-44 w-full opacity-0 transition-opacity duration-500 sm:h-56 dark:opacity-100"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="bgWaveDark1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.16" />
              <stop offset="50%" stopColor="#2563eb" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="bgWaveDark2" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.12" />
              <stop offset="55%" stopColor="#3b82f6" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <path
            d="M0,195 C300,125 580,240 900,160 C1140,100 1320,155 1440,115 L1440,260 L0,260 Z"
            fill="url(#bgWaveDark1)"
          />
          <path
            d="M0,225 C380,165 720,250 1070,180 C1260,142 1360,180 1440,155 L1440,260 L0,260 Z"
            fill="url(#bgWaveDark2)"
          />
        </svg>
      </div>

      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 p-4 sm:p-6 lg:p-7">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
