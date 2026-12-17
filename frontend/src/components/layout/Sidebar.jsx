import { NavLink } from 'react-router-dom';
import {
  Bot,
  Database,
  FileText,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAppStore } from '@/store/useAppStore';

const NAV_ITEMS = [
  { label: 'Overview', to: ROUTES.HOME, icon: LayoutDashboard },
  { label: 'AI Chat', to: ROUTES.CHAT, icon: MessageSquare },
  { label: 'Documents', to: ROUTES.DOCUMENTS, icon: FileText },
  { label: 'Knowledge Base', to: ROUTES.KNOWLEDGE_BASE, icon: Database },
  { label: 'AI Agents', to: ROUTES.AGENTS, icon: Bot },
  { label: 'Admin & RBAC', to: ROUTES.ADMIN, icon: ShieldCheck },
];

export function Sidebar() {
  const { sidebarOpen, mobileMenuOpen, setMobileMenuOpen } = useAppStore();

  const navContent = (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Primary Navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === ROUTES.HOME}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(sidebarOpen || mobileMenuOpen) && <span>{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden border-r border-slate-200 bg-white transition-all duration-200 lg:flex lg:flex-col ${
          sidebarOpen ? 'w-64' : 'w-18'
        }`}
      >
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sky-400 font-bold">
            AI
          </div>
          {sidebarOpen && (
            <div className="overflow-hidden">
              <p className="truncate text-sm font-semibold text-slate-900">Enterprise AI</p>
              <p className="truncate text-xs text-slate-500">Knowledge Platform</p>
            </div>
          )}
        </div>
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-sm font-semibold text-slate-900">Enterprise AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
