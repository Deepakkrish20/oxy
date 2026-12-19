import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { ADMIN_SIDEBAR_SECTIONS } from '@/lib/sidebarConfig';
import {
  BrandedSidebarHeader,
  SidebarSection,
  SidebarTab,
} from '@/components/layout/sidebars/SidebarPrimitives';

export function AdminSidebarContent({ onNavigate }) {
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
      <BrandedSidebarHeader railWindow="admin" onNavigate={onNavigate}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-02)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter admin settings..."
            aria-label="Filter admin settings"
            className="h-8 w-full rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] pr-7 pl-8 text-xs text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:border-[var(--theme-primary-05)] focus:outline-none dark:bg-[var(--background-tint-03)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[var(--text-02)] hover:text-[var(--text-05)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </BrandedSidebarHeader>

      <div className="cube-sidebar-scroll px-2.5 pb-4">
        {filteredSections.length === 0 ? (
          <p className="px-3 py-4 text-xs text-[var(--text-02)]">
            No admin settings match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          filteredSections.map((section) => (
            <SidebarSection key={section.id} title={section.title}>
              {section.items.map((item) => {
                const isSelected = item.exact
                  ? location.pathname === item.to
                  : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <SidebarTab
                    key={item.id}
                    icon={item.icon}
                    to={item.to}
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
    </>
  );
}
