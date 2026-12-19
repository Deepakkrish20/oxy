import { useEffect, useState } from 'react';
import { CalendarClock, Globe, Loader2, RefreshCw } from 'lucide-react';
import { ConnectorFields } from '@/features/knowledge-base/components/ConnectorFields';
import {
  buildConnectorPayloads,
  getInitialConnectorFields,
} from '@/features/knowledge-base/components/connectorPayloadUtils';

export function ConnectorSyncPanel({
  connectorTypes,
  knowledgeBases,
  isSyncing,
  isSavingSchedule,
  onSync,
  onSaveConfig,
}) {
  const [selectedKbId, setSelectedKbId] = useState('');
  const [connectorType, setConnectorType] = useState('');
  const [fields, setFields] = useState({});
  const [connectionName, setConnectionName] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState('60');

  useEffect(() => {
    if (!selectedKbId && knowledgeBases.length > 0) {
      setSelectedKbId(knowledgeBases[0].id);
    }
  }, [knowledgeBases, selectedKbId]);

  useEffect(() => {
    if (!connectorType && connectorTypes.length > 0) {
      const initialType = connectorTypes[0].connector_type;
      setConnectorType(initialType);
      setFields(getInitialConnectorFields(initialType));
    }
  }, [connectorTypes, connectorType]);

  if (connectorTypes.length === 0 || knowledgeBases.length === 0) {
    return null;
  }

  const activeMeta = connectorTypes.find((c) => c.connector_type === connectorType);

  const handleTypeChange = (nextType) => {
    setConnectorType(nextType);
    setFields(getInitialConnectorFields(nextType));
  };

  const handleSyncNow = (event) => {
    event.preventDefault();
    if (!selectedKbId || !connectorType) return;
    const { config, credentials } = buildConnectorPayloads(connectorType, fields);
    onSync({
      knowledge_base_id: selectedKbId,
      connector_type: connectorType,
      config: { ...config, ...credentials },
    });
  };

  const handleSaveSchedule = () => {
    if (!selectedKbId || !connectorType || !connectionName.trim()) return;
    const { config, credentials } = buildConnectorPayloads(connectorType, fields);
    onSaveConfig({
      knowledge_base_id: selectedKbId,
      connector_type: connectorType,
      name: connectionName.trim(),
      config,
      credentials,
      sync_interval_minutes: intervalMinutes ? Number(intervalMinutes) : null,
      is_enabled: true,
    });
    setConnectionName('');
  };

  return (
    <section className="theme-transition onyx-surface p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--theme-primary-01)] text-[var(--theme-primary-05)]">
          <Globe className="h-4.5 w-4.5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[var(--text-05)]">
            External Connector Sync &amp; Scheduling
          </h3>
          <p className="text-xs text-[var(--text-03)]">
            {activeMeta?.description ||
              'Connect Google Drive, Notion, Slack, GitHub, or Web URLs for automatic ingestion.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSyncNow} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <select
            value={connectorType}
            onChange={(event) => handleTypeChange(event.target.value)}
            aria-label="Connector type"
            className="cube-input text-xs font-medium"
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
            className="cube-input text-xs font-medium"
          >
            {knowledgeBases.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name}
              </option>
            ))}
          </select>

          <ConnectorFields connectorType={connectorType} fields={fields} onChange={setFields} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-white/[0.07]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={connectionName}
              onChange={(event) => setConnectionName(event.target.value)}
              placeholder="Connection name to save & schedule..."
              aria-label="Saved connector name"
              className="onyx-input w-56 text-xs"
            />
            <select
              value={intervalMinutes}
              onChange={(event) => setIntervalMinutes(event.target.value)}
              aria-label="Sync schedule interval"
              className="cube-input w-auto text-xs font-medium"
            >
              <option value="">Manual Only</option>
              <option value="15">Every 15 min</option>
              <option value="60">Every 1 hour</option>
              <option value="360">Every 6 hours</option>
              <option value="1440">Daily</option>
            </select>
            <button
              type="button"
              disabled={isSavingSchedule || !connectionName.trim()}
              onClick={handleSaveSchedule}
              className="onyx-btn-secondary disabled:opacity-50"
            >
              {isSavingSchedule ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CalendarClock className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              )}
              <span>Save Schedule</span>
            </button>
          </div>

          <button type="submit" disabled={isSyncing} className="onyx-btn-primary shrink-0">
            {isSyncing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Sync Once Now</span>
          </button>
        </div>
      </form>
    </section>
  );
}
