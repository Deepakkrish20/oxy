import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { ADMIN_SIDEBAR_SECTIONS } from '@/lib/sidebarConfig';
import {
  BrandedSidebarHeader,
  SidebarFooter,
  SidebarSection,
  SidebarTab,
} from '@/components/layout/sidebars/SidebarPrimitives';

export function AdminSidebarContent({ folded = false, onToggleFold, onNavigate }) {
  const location = useLocation();
  const [query, setQuery] = useState('');

  const filteredSections = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return ADMIN_SIDEBAR_SECTIONS;
    return ADMIN_SIDEBAR_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => item.label.toLowerCase().includes(term)),
    })).filter((section) => section.items.length > 0);
  }, [query]);

  return (
    <>
      <BrandedSidebarHeader
        railWindow="admin"
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={onNavigate}
      >
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-white/55" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search..."
            aria-label="Filter admin settings"
            className="h-8 w-full rounded-lg border border-[var(--sidebar-border)] bg-[var(--sidebar-input-bg)] pr-7 pl-8 text-xs text-white placeholder:text-white/50 focus:border-white/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-white/60 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </BrandedSidebarHeader>

      <div className={`cube-sidebar-scroll pb-4 ${folded ? 'px-2' : 'px-2.5'}`}>
        {filteredSections.length === 0 ? (
          <p className="px-3 py-4 text-xs text-white/60">
            No admin settings match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          filteredSections.map((section) => (
            <SidebarSection key={section.id} title={section.title} folded={folded}>
              {section.items.map((item) => {
                const isSelected = item.exact
                  ? location.pathname === item.to
                  : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <SidebarTab
                    key={item.id}
                    icon={item.icon}
                    to={item.to}
                    folded={folded}
                    tooltip={item.label}
                    selected={isSelected}
                    onClick={onNavigate}
                  >
                    {item.label}
                  </SidebarTab>
                );
              })}
            </SidebarSection>
          ))
        )}
      </div>

      <SidebarFooter mode="admin" folded={folded} onNavigate={onNavigate} />
    </>
  );
}
