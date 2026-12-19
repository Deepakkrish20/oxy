import { useEffect, useMemo, useState } from 'react';
import { Loader2, Play, X } from 'lucide-react';
import { getConnectorCatalogMeta } from '@/features/admin/connectors/connectorCatalog';
import { ConnectorFields } from '@/features/knowledge-base/components/ConnectorFields';
import {
  buildConnectorPayloads,
  getInitialConnectorFields,
} from '@/features/knowledge-base/components/connectorPayloadUtils';
import {
  useCreateConnectorConfigMutation,
  useKnowledgeBasesQuery,
  useSyncConnectorConfigMutation,
} from '@/hooks/useKnowledgeBaseQueries';

const SCHEDULE_OPTIONS = [
  { value: '', label: 'Manual Sync Only' },
  { value: '15', label: 'Every 15 Minutes' },
  { value: '60', label: 'Hourly (60m)' },
  { value: '360', label: 'Every 6 Hours' },
  { value: '1440', label: 'Daily (24h)' },
];

export function ConnectorSetupModal({ open = false, connectorType = null, onClose, onCreated }) {
  const meta = getConnectorCatalogMeta(connectorType);
  const Icon = meta.icon;

  const kbsQuery = useKnowledgeBasesQuery();
  const createMutation = useCreateConnectorConfigMutation();
  const syncMutation = useSyncConnectorConfigMutation();

  const kbs = useMemo(() => kbsQuery.data?.data?.items || [], [kbsQuery.data]);

  const [name, setName] = useState('');
  const [kbId, setKbId] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState('60');
  const [fields, setFields] = useState({});
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open || !connectorType) return;
    setErrorMsg('');
    setName(`${meta.title} Sync`);
    setFields(getInitialConnectorFields(connectorType));
    setIntervalMinutes('60');
  }, [open, connectorType, meta.title]);

  useEffect(() => {
    if (!kbId && kbs.length > 0) {
      setKbId(kbs[0].id);
    }
  }, [kbId, kbs]);

  if (!open || !connectorType) return null;

  const submitConnector = async (runImmediateSync) => {
    setErrorMsg('');
    if (!kbId) {
      setErrorMsg('Create a Knowledge Base first before adding a connector.');
      return;
    }
    if (!name.trim()) {
      setErrorMsg('Connector name is required.');
      return;
    }
    try {
      const { config, credentials } = buildConnectorPayloads(connectorType, fields);
      const created = await createMutation.mutateAsync({
        knowledge_base_id: kbId,
        connector_type: connectorType,
        name: name.trim(),
        config,
        credentials,
        sync_interval_minutes: intervalMinutes ? Number(intervalMinutes) : null,
        is_enabled: true,
      });
      const createdId = created?.data?.id;
      if (runImmediateSync && createdId) {
        await syncMutation.mutateAsync(createdId);
      }
      onCreated?.(created?.data);
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Failed to save connector configuration.'
      );
    }
  };

  const isBusy = createMutation.isPending || syncMutation.isPending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Set up ${meta.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="cube-surface-elevated flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--border-01)] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
              <Icon className={`h-4.5 w-4.5 ${meta.iconColor}`} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-05)]">
                Connect {meta.title}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-03)]">{meta.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--text-02)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitConnector(true);
          }}
          className="space-y-3.5 overflow-y-auto px-5 py-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Connector Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="cube-input text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Target Knowledge Base
              </label>
              <select
                value={kbId}
                onChange={(e) => setKbId(e.target.value)}
                className="cube-input text-xs"
              >
                {kbs.length === 0 ? (
                  <option value="">No Knowledge Base available</option>
                ) : (
                  kbs.map((kb) => (
                    <option key={kb.id} value={kb.id}>
                      {kb.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-[var(--text-04)]">
              Source Configuration &amp; Credentials
            </label>
            <div className="grid gap-2.5">
              <ConnectorFields
                connectorType={connectorType}
                fields={fields}
                onChange={setFields}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Automatic Refresh Schedule
            </label>
            <select
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(e.target.value)}
              className="cube-input text-xs"
            >
              {SCHEDULE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-01)] pt-3">
            <button type="button" onClick={onClose} className="cube-btn-secondary text-xs">
              Cancel
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => submitConnector(false)}
              className="cube-btn-secondary text-xs"
            >
              Save Only
            </button>
            <button type="submit" disabled={isBusy} className="cube-btn-primary text-xs">
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>Connect &amp; Sync Now</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
