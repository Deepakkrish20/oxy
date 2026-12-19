import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Plug, Plus, Search } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { CONNECTOR_CATALOG } from '@/features/admin/connectors/connectorCatalog';
import { ConnectorSetupModal } from '@/features/admin/connectors/ConnectorSetupModal';

const CATEGORY_ORDER = [
  'Web & Documentation',
  'Cloud Storage & Files',
  'Knowledge & Wikis',
  'Engineering & Code',
  'Messaging & Teams',
];

export function ConnectorsCatalogPage() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeConnectorType, setActiveConnectorType] = useState(null);

  const groupedCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = CONNECTOR_CATALOG.filter(
      (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );

    const groups = [];
    CATEGORY_ORDER.forEach((cat) => {
      const items = filtered.filter((item) => item.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    });
    return groups;
  }, [searchTerm]);

  const handleTileClick = (item) => {
    if (item.mode === 'files') {
      navigate(ROUTES.DOCUMENTS);
      return;
    }
    setActiveConnectorType(item.type);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <Plug className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Add Connector
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Connect external knowledge sources into tenant-isolated vector Knowledge Bases.
            </p>
          </div>
        </div>

        <Link to={ROUTES.ADMIN_INDEXING_STATUS} className="cube-btn-secondary text-xs">
          <Activity className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
          <span>Indexing Status</span>
        </Link>
      </div>

      {/* Search Bar matching Onyx CatalogPage */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-02)]" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search connectors (Web, Google Drive, Notion, Slack, GitHub)..."
          aria-label="Search connectors"
          className="cube-input py-2 !pl-9 text-xs sm:text-sm"
        />
      </div>

      {groupedCatalog.length === 0 ? (
        <div className="cube-surface p-10 text-center text-xs text-[var(--text-03)]">
          No connectors match &ldquo;{searchTerm}&rdquo;.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedCatalog.map(({ category, items }) => (
            <section key={category} className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wider text-[var(--text-02)] uppercase">
                {category}
              </h2>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => handleTileClick(item)}
                      className="group flex flex-col justify-between rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4 text-left transition-all hover:border-[var(--theme-primary-05)]/60 hover:shadow-[var(--shadow-box-01)]"
                    >
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
                            <Icon className={`h-4.5 w-4.5 ${item.iconColor}`} />
                          </div>
                          <span className="rounded-full bg-[var(--background-tint-02)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-03)]">
                            {item.badge}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[var(--text-05)]">{item.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-03)]">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                        {item.mode === 'files' ? (
                          <>
                            <span>Open Upload Center</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>Configure Source</span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <ConnectorSetupModal
        open={Boolean(activeConnectorType)}
        connectorType={activeConnectorType}
        onClose={() => setActiveConnectorType(null)}
        onCreated={() => navigate(ROUTES.ADMIN_INDEXING_STATUS)}
      />
    </div>
  );
}
