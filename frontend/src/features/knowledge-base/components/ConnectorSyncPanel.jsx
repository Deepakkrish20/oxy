import { useEffect, useState } from 'react';
import { Globe, Loader2, RefreshCw } from 'lucide-react';

export function ConnectorSyncPanel({ connectorTypes, knowledgeBases, isSyncing, onSync }) {
  const [selectedKbId, setSelectedKbId] = useState('');
  const [connectorType, setConnectorType] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');

  useEffect(() => {
    if (!selectedKbId && knowledgeBases.length > 0) {
      setSelectedKbId(knowledgeBases[0].id);
    }
  }, [knowledgeBases, selectedKbId]);

  useEffect(() => {
    if (!connectorType && connectorTypes.length > 0) {
      setConnectorType(connectorTypes[0].connector_type);
    }
  }, [connectorTypes, connectorType]);

  if (connectorTypes.length === 0 || knowledgeBases.length === 0) {
    return null;
  }

  const activeMeta = connectorTypes.find((c) => c.connector_type === connectorType);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedKbId || !connectorType || !sourceUrl.trim()) {
      return;
    }

    onSync({
      knowledge_base_id: selectedKbId,
      connector_type: connectorType,
      config: {
        url: sourceUrl.trim(),
        ...(sourceTitle.trim() ? { title: sourceTitle.trim() } : {}),
      },
    });
    setSourceUrl('');
    setSourceTitle('');
  };

  return (
    <section className="theme-transition rounded-2xl border border-slate-200/85 bg-white/90 p-5 shadow-xs backdrop-blur-xl dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-lg dark:shadow-black/30">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-sky-500/15 dark:text-sky-300">
          <Globe className="h-4.5 w-4.5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            External Connector Sync
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeMeta?.description || 'Ingest external sources directly into a knowledge base.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-4">
        <select
          value={connectorType}
          onChange={(event) => setConnectorType(event.target.value)}
          aria-label="Connector type"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none dark:border-sky-400/25 dark:bg-[#0d1d42] dark:text-slate-100"
        >
          {connectorTypes.map((item) => (
            <option key={item.connector_type} value={item.connector_type}>
              {item.display_name}
            </option>
          ))}
        </select>

        <select
          value={selectedKbId}
          onChange={(event) => setSelectedKbId(event.target.value)}
          aria-label="Target knowledge base for sync"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none dark:border-sky-400/25 dark:bg-[#0d1d42] dark:text-slate-100"
        >
          {knowledgeBases.map((kb) => (
            <option key={kb.id} value={kb.id}>
              {kb.name}
            </option>
          ))}
        </select>

        <input
          type="url"
          required
          value={sourceUrl}
          onChange={(event) => setSourceUrl(event.target.value)}
          placeholder="https://example.com/docs"
          aria-label="Source URL"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
        />

        <div className="flex gap-2">
          <input
            type="text"
            value={sourceTitle}
            onChange={(event) => setSourceTitle(event.target.value)}
            placeholder="Optional title"
            aria-label="Optional document title"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-sky-400/25 dark:bg-[#071128] dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={isSyncing || !sourceUrl.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {isSyncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Sync</span>
          </button>
        </div>
      </form>
    </section>
  );
}
