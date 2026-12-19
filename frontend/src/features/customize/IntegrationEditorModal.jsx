import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Loader2, Plug, X } from 'lucide-react';
import {
  useCreateIntegrationMutation,
  useProbeIntegrationPreviewMutation,
  useUpdateIntegrationMutation,
} from '@/hooks/useCustomizeQueries';

const KIND_OPTIONS = [
  { id: 'mcp', label: 'MCP Server', placeholder: 'https://mcp.example.com/sse' },
  { id: 'openapi', label: 'OpenAPI / REST', placeholder: 'https://api.example.com' },
  { id: 'graphql', label: 'GraphQL API', placeholder: 'https://api.example.com/graphql' },
];

const AUTH_OPTIONS = [
  { id: 'none', label: 'No Auth (Public)' },
  { id: 'bearer', label: 'Bearer Token' },
  { id: 'api_key_header', label: 'Custom API Key Header' },
  { id: 'oauth_user', label: 'Per-User OAuth Pass-Through' },
];

export function IntegrationEditorModal({
  open = false,
  editingIntegration = null,
  onClose,
  onSaved,
}) {
  const createMutation = useCreateIntegrationMutation();
  const updateMutation = useUpdateIntegrationMutation();
  const probeMutation = useProbeIntegrationPreviewMutation();

  const [name, setName] = useState('');
  const [kind, setKind] = useState('mcp');
  const [description, setDescription] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [authType, setAuthType] = useState('none');
  const [authHeaderName, setAuthHeaderName] = useState('X-API-Key');
  const [authSecret, setAuthSecret] = useState('');
  const [openapiSpecText, setOpenapiSpecText] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [probeResult, setProbeResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setProbeResult(null);
    if (editingIntegration) {
      setName(editingIntegration.name || '');
      setKind(editingIntegration.kind || 'mcp');
      setDescription(editingIntegration.description || '');
      setEndpointUrl(editingIntegration.endpoint_url || '');
      setAuthType(editingIntegration.auth_type || 'none');
      setAuthHeaderName(editingIntegration.auth_header_name || 'X-API-Key');
      setAuthSecret('');
      setOpenapiSpecText(
        editingIntegration.openapi_spec_json
          ? JSON.stringify(editingIntegration.openapi_spec_json, null, 2)
          : ''
      );
      setIsPublic(editingIntegration.is_public ?? true);
    } else {
      setName('');
      setKind('mcp');
      setDescription('');
      setEndpointUrl('');
      setAuthType('none');
      setAuthHeaderName('X-API-Key');
      setAuthSecret('');
      setOpenapiSpecText('');
      setIsPublic(true);
    }
  }, [open, editingIntegration]);

  if (!open) return null;

  const parseSpecOrError = () => {
    if (!openapiSpecText.trim()) return null;
    try {
      const parsed = JSON.parse(openapiSpecText);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('OpenAPI specification must be a JSON object.');
      }
      return parsed;
    } catch (err) {
      setErrorMsg(`Invalid OpenAPI JSON: ${err.message}`);
      return undefined;
    }
  };

  const handleProbe = async () => {
    setErrorMsg('');
    const parsedSpec = kind === 'openapi' ? parseSpecOrError() : null;
    if (parsedSpec === undefined) return;
    try {
      const res = await probeMutation.mutateAsync({
        kind,
        endpoint_url: endpointUrl.trim(),
        auth_type: authType,
        auth_header_name: authType === 'api_key_header' ? authHeaderName.trim() : null,
        auth_secret: authSecret.trim() || null,
        openapi_spec_json: parsedSpec,
      });
      setProbeResult(res?.data || null);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message || err?.message || 'Failed to probe integration endpoint.'
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const parsedSpec = kind === 'openapi' ? parseSpecOrError() : null;
    if (parsedSpec === undefined) return;

    const payload = {
      name: name.trim(),
      kind,
      description: description.trim(),
      endpoint_url: endpointUrl.trim(),
      auth_type: authType,
      auth_header_name: authType === 'api_key_header' ? authHeaderName.trim() : null,
      ...(authSecret.trim() ? { auth_secret: authSecret.trim() } : {}),
      openapi_spec_json: parsedSpec,
      is_public: isPublic,
    };

    try {
      if (editingIntegration) {
        await updateMutation.mutateAsync({ id: editingIntegration.id, payload });
        onSaved?.(`Updated integration "${payload.name}".`);
      } else {
        await createMutation.mutateAsync(payload);
        onSaved?.(`Added integration "${payload.name}".`);
      }
      onClose?.();
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          err?.message ||
          'Failed to save integration.'
      );
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;
  const activeKindMeta = KIND_OPTIONS.find((k) => k.id === kind) || KIND_OPTIONS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingIntegration ? 'Edit Action Integration' : 'Add Action Integration'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--border-01)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
              <Plug className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-05)]">
                {editingIntegration ? `Edit "${editingIntegration.name}"` : 'Add Action / MCP Tool'}
              </h2>
              <p className="text-xs text-[var(--text-03)]">
                Connect MCP servers, OpenAPI REST services, or GraphQL endpoints for AI Agents.
              </p>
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

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-3 gap-2">
            {KIND_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKind(opt.id)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  kind === opt.id
                    ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/15 text-[var(--theme-primary-04)]'
                    : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Integration Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jira Ticket MCP"
                className="cube-input text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Endpoint URL
              </label>
              <input
                type="url"
                required
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder={activeKindMeta.placeholder}
                className="cube-input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what external actions this tool provides to agents"
              className="cube-input text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Authentication
              </label>
              <select
                value={authType}
                onChange={(e) => setAuthType(e.target.value)}
                className="cube-input text-xs"
              >
                {AUTH_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {authType === 'api_key_header' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Header Name
                </label>
                <input
                  type="text"
                  value={authHeaderName}
                  onChange={(e) => setAuthHeaderName(e.target.value)}
                  placeholder="X-API-Key"
                  className="cube-input text-xs"
                />
              </div>
            )}
          </div>

          {(authType === 'bearer' || authType === 'api_key_header') && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                {editingIntegration?.has_secret ? 'Update Secret Token (leave blank to keep)' : 'API Token / Secret'}
              </label>
              <input
                type="password"
                value={authSecret}
                onChange={(e) => setAuthSecret(e.target.value)}
                placeholder={editingIntegration?.masked_secret || 'Paste encrypted bearer token or API key'}
                className="cube-input text-xs"
              />
            </div>
          )}

          {kind === 'openapi' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                OpenAPI 3.x / Swagger JSON Specification (optional if URL returns JSON)
              </label>
              <textarea
                rows={6}
                value={openapiSpecText}
                onChange={(e) => setOpenapiSpecText(e.target.value)}
                placeholder='{"openapi":"3.0.0","paths":{"/v1/status":{"get":{"operationId":"get_status","summary":"Check service health"}}}}'
                className="cube-input font-mono text-[11px]"
              />
            </div>
          )}

          {probeResult && (
            <div
              className={`rounded-xl border p-3 text-xs ${
                probeResult.reachable
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{probeResult.message}</span>
              </div>
              {(probeResult.discovered_tools || []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {probeResult.discovered_tools.map((tool) => (
                    <span
                      key={`${tool.method}-${tool.name}`}
                      className="rounded-md bg-black/30 px-2 py-0.5 font-mono text-[10px]"
                    >
                      {tool.method} · {tool.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-04)]">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--theme-primary-05)]"
            />
            <span>Available to all members in Agent Builder</span>
          </label>

          {errorMsg && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-01)] pt-3">
            <button
              type="button"
              onClick={handleProbe}
              disabled={!endpointUrl.trim() || probeMutation.isPending}
              className="cube-btn-secondary text-xs"
            >
              {probeMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Activity className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span>Test &amp; Discover Tools</span>
            </button>

            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="cube-btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" disabled={isBusy} className="cube-btn-primary text-xs">
                {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editingIntegration ? 'Save Integration' : 'Add Integration'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
