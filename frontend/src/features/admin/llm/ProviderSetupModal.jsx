import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Loader2, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { getProviderCatalogMeta } from '@/features/admin/llm/providerCatalog';
import {
  useCreateLlmProviderMutation,
  useTestLlmProviderMutation,
  useUpdateLlmProviderMutation,
} from '@/hooks/useLlmQueries';

export function ProviderSetupModal({
  open = false,
  providerType = null,
  existingProvider = null,
  onClose,
}) {
  const meta = getProviderCatalogMeta(existingProvider?.provider_type || providerType);
  const Icon = meta.icon;
  const isEditing = Boolean(existingProvider);

  const createMutation = useCreateLlmProviderMutation();
  const updateMutation = useUpdateLlmProviderMutation();
  const testMutation = useTestLlmProviderMutation();

  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [selectedModels, setSelectedModels] = useState([]);
  const [discoveredModels, setDiscoveredModels] = useState([]);
  const [isDefault, setIsDefault] = useState(false);
  const [customModelInput, setCustomModelInput] = useState('');
  const [testResult, setTestResult] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setTestResult(null);
    setApiKey('');
    setCustomModelInput('');

    if (existingProvider) {
      setName(existingProvider.name || meta.defaultName);
      setBaseUrl(existingProvider.base_url || meta.defaultUrl || '');
      setDefaultModel(existingProvider.default_model || meta.defaultModel || '');
      const existingList = existingProvider.available_models?.length
        ? existingProvider.available_models
        : [existingProvider.default_model].filter(Boolean);
      setSelectedModels(existingList);
      setDiscoveredModels(
        Array.from(new Set([...existingList, ...(meta.suggestedModels || [])]))
      );
      setIsDefault(Boolean(existingProvider.is_default));
    } else {
      setName(meta.defaultName || '');
      setBaseUrl(meta.defaultUrl || '');
      setDefaultModel(meta.defaultModel || '');
      const initialList = Array.from(
        new Set([meta.defaultModel, ...(meta.suggestedModels || [])].filter(Boolean))
      );
      setSelectedModels(meta.defaultModel ? [meta.defaultModel] : initialList.slice(0, 1));
      setDiscoveredModels(initialList);
      setIsDefault(false);
    }
  }, [open, existingProvider, meta]);

  if (!open) return null;

  const allCandidateModels = Array.from(
    new Set([...discoveredModels, ...selectedModels, defaultModel].filter(Boolean))
  );

  const handleToggleModel = (modelName) => {
    setSelectedModels((prev) =>
      prev.includes(modelName) ? prev.filter((m) => m !== modelName) : [...prev, modelName]
    );
  };

  const handleSelectAll = () => {
    if (selectedModels.length === allCandidateModels.length) {
      setSelectedModels(defaultModel ? [defaultModel] : []);
    } else {
      setSelectedModels(allCandidateModels);
    }
  };

  const handleAddCustomModel = () => {
    const trimmed = customModelInput.trim();
    if (!trimmed) return;
    setDiscoveredModels((prev) => Array.from(new Set([...prev, trimmed])));
    setSelectedModels((prev) => Array.from(new Set([...prev, trimmed])));
    if (!defaultModel) setDefaultModel(trimmed);
    setCustomModelInput('');
  };

  const handleTest = async () => {
    setFormError('');
    setTestResult(null);
    try {
      const res = await testMutation.mutateAsync({
        provider_id: existingProvider?.id || null,
        provider_type: meta.id,
        base_url: baseUrl.trim() || null,
        api_key: apiKey.trim() || null,
        default_model: defaultModel.trim() || null,
        run_completion_probe: false,
      });
      const result = res?.data;
      setTestResult(result);
      if (result?.discovered_models?.length) {
        const merged = Array.from(
          new Set([...result.discovered_models, ...(meta.suggestedModels || [])])
        );
        setDiscoveredModels(merged);
        if (!selectedModels.length) {
          setSelectedModels(result.discovered_models.slice(0, 6));
        }
        if (!defaultModel && result.discovered_models[0]) {
          setDefaultModel(result.discovered_models[0]);
        }
      }
    } catch (err) {
      setTestResult({ healthy: false, error: err?.message || 'Connection test failed.' });
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError('');
    const resolvedDefault = (defaultModel || selectedModels[0] || meta.defaultModel || '').trim();
    if (!name.trim()) {
      setFormError('Provider name is required.');
      return;
    }
    if (!resolvedDefault) {
      setFormError('Select or enter at least one default model.');
      return;
    }

    const modelsToSave = Array.from(new Set([resolvedDefault, ...selectedModels]));

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({
          providerId: existingProvider.id,
          payload: {
            name: name.trim(),
            base_url: baseUrl.trim() || null,
            ...(apiKey.trim() ? { api_key: apiKey.trim() } : {}),
            default_model: resolvedDefault,
            available_models: modelsToSave,
            is_default: isDefault,
          },
        });
      } else {
        await createMutation.mutateAsync({
          name: name.trim(),
          provider_type: meta.id,
          base_url: baseUrl.trim() || null,
          api_key: apiKey.trim() || null,
          default_model: resolvedDefault,
          available_models: modelsToSave,
          is_default: isDefault,
          is_active: true,
        });
      }
      onClose?.();
    } catch (err) {
      setFormError(err?.message || 'Unable to save LLM provider configuration.');
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Set up ${meta.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="cube-surface-elevated flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] shadow-2xl">
        {/* Header matching Onyx Set up <Provider> modal */}
        <div className="flex items-start justify-between border-b border-[var(--border-01)] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
              <Icon className={`h-4.5 w-4.5 ${meta.badgeColor}`} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-05)]">
                {isEditing ? `Configure ${meta.title}` : `Set up ${meta.title}`}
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

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Provider Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={meta.defaultName}
                  className="cube-input text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                  Default Model
                </label>
                <input
                  type="text"
                  required
                  value={defaultModel}
                  onChange={(e) => setDefaultModel(e.target.value)}
                  placeholder={meta.defaultModel}
                  className="cube-input text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                API Base URL
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={meta.defaultUrl}
                className="cube-input font-mono text-xs"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--text-04)]">API Key</label>
                <span className="text-[11px] text-[var(--text-02)]">
                  {isEditing && existingProvider?.has_api_key
                    ? `Saved (${existingProvider.masked_api_key}) — leave blank to keep`
                    : meta.requiresApiKey
                      ? 'Encrypted at rest before storage'
                      : 'Optional for local runtimes'}
                </span>
              </div>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={isEditing ? 'Enter new key to rotate...' : 'sk-... / AIza...'}
                className="cube-input font-mono text-xs"
              />
            </div>

            {/* Models Selection Section matching Onyx modal */}
            <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-3">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-[var(--text-05)]">Models</h3>
                  <p className="text-[11px] text-[var(--text-03)]">
                    Select models to expose to users in Chat and Agent builders.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-xs font-semibold text-[var(--theme-primary-05)] hover:underline dark:text-[var(--theme-primary-04)]"
                >
                  {selectedModels.length === allCandidateModels.length
                    ? 'Deselect All'
                    : 'Select All'}
                </button>
              </div>

              <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                {allCandidateModels.map((modelName) => {
                  const checked = selectedModels.includes(modelName);
                  return (
                    <label
                      key={modelName}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                        checked
                          ? 'border-[var(--theme-primary-05)]/50 bg-[var(--theme-primary-01)] text-[var(--text-05)]'
                          : 'border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked
                              ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)] text-white'
                              : 'border-[var(--border-02)]'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleModel(modelName)}
                          className="sr-only"
                        />
                        <span className="font-mono text-[11px]">{modelName}</span>
                      </div>
                      {modelName === defaultModel && (
                        <span className="rounded bg-[var(--background-tint-02)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)]">
                          Default
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="text"
                  value={customModelInput}
                  onChange={(e) => setCustomModelInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomModel();
                    }
                  }}
                  placeholder="Add custom model ID..."
                  className="cube-input py-1.5 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomModel}
                  className="cube-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                >
                  Add
                </button>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-04)]">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[var(--border-02)] accent-[var(--theme-primary-05)]"
              />
              <span>Set as primary workspace provider</span>
            </label>

            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  testResult.healthy
                    ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                }`}
              >
                {testResult.healthy ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                )}
                <div>
                  <p className="font-semibold">
                    {testResult.healthy
                      ? `Connected (${testResult.discovered_models?.length || 0} models discovered)`
                      : 'Connection check failed'}
                  </p>
                  {testResult.error && <p className="mt-0.5 text-[11px]">{testResult.error}</p>}
                </div>
              </div>
            )}

            {formError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {formError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-01)] bg-[var(--background-tint-01)] px-5 py-3">
            <button
              type="button"
              onClick={handleTest}
              disabled={testMutation.isPending}
              className="cube-btn-secondary text-xs"
            >
              {testMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Test &amp; Fetch Models</span>
            </button>

            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="cube-btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" disabled={isSaving} className="cube-btn-primary text-xs">
                {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isEditing ? 'Save Changes' : 'Connect'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
