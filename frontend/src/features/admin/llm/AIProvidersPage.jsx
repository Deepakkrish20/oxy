import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Cpu,
  Loader2,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import {
  getProviderCatalogMeta,
  PROVIDER_CATALOG,
} from '@/features/admin/llm/providerCatalog';
import { ProviderSetupModal } from '@/features/admin/llm/ProviderSetupModal';
import {
  useAdminWorkspaceSettingsQuery,
  useDeleteLlmProviderMutation,
  useLlmModelsQuery,
  useLlmProvidersQuery,
  useUpdateAdminWorkspaceSettingsMutation,
  useUpdateLlmProviderMutation,
} from '@/hooks/useLlmQueries';

function OnyxSwitch({ checked, disabled, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? 'bg-[var(--theme-primary-05)]' : 'bg-zinc-600 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function AIProvidersPage() {
  const providersQuery = useLlmProvidersQuery();
  const catalogQuery = useLlmModelsQuery();
  const settingsQuery = useAdminWorkspaceSettingsQuery();
  const updateSettingsMutation = useUpdateAdminWorkspaceSettingsMutation();
  const updateProviderMutation = useUpdateLlmProviderMutation();
  const deleteProviderMutation = useDeleteLlmProviderMutation();

  const [searchTerm, setSearchTerm] = useState('');
  const [modalState, setModalState] = useState({
    open: false,
    providerType: null,
    existingProvider: null,
  });
  const [notice, setNotice] = useState('');

  const configuredProviders = providersQuery.data?.data || [];
  const catalog = catalogQuery.data?.data;
  const models = useMemo(() => catalog?.models || [], [catalog]);
  const workspaceSettings = settingsQuery.data?.data;
  const modelSettings = workspaceSettings?.models || {
    default_provider: catalog?.default_provider || null,
    default_model: catalog?.default_model || null,
    auto_mode: false,
    reasoning_override_enabled: true,
    temperature_override_enabled: true,
  };

  const primaryCards = PROVIDER_CATALOG.filter((p) => {
    if (p.group !== 'primary') return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q);
  });

  const extendedCards = PROVIDER_CATALOG.filter((p) => {
    if (p.group !== 'extended') return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q);
  });

  const handlePatchModelsSettings = async (patch) => {
    setNotice('');
    await updateSettingsMutation.mutateAsync({
      models: {
        ...modelSettings,
        ...patch,
      },
    });
    setNotice('Default model & session control settings saved.');
    setTimeout(() => setNotice(''), 2500);
  };

  const handleSetDefaultProvider = async (providerId) => {
    await updateProviderMutation.mutateAsync({
      providerId,
      payload: { is_default: true },
    });
  };

  const handleDeleteProvider = async (providerId) => {
    await deleteProviderMutation.mutateAsync(providerId);
  };

  const activeDefaultValue =
    modelSettings.default_provider && modelSettings.default_model
      ? `${modelSettings.default_provider}::${modelSettings.default_model}`
      : catalog?.default_provider && catalog?.default_model
        ? `${catalog.default_provider}::${catalog.default_model}`
        : '';

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      {/* Page Title matching Onyx Language Models / AI Providers */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--text-05)]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              AI Providers &amp; Language Models
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Manage default models, session controls, and connected cloud/local LLM providers.
            </p>
          </div>
        </div>

        {notice && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {notice}
          </span>
        )}
      </div>

      {/* Top Onyx-style Matte Black Controls Card */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] divide-y divide-[var(--border-01)]">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div>
            <p className="text-xs font-semibold text-[var(--text-05)]">Default Model</p>
            <p className="text-[11px] text-[var(--text-03)]">Used for new sessions by default.</p>
          </div>
          <select
            value={activeDefaultValue}
            onChange={(e) => {
              const [provider, model] = e.target.value.split('::');
              handlePatchModelsSettings({
                default_provider: provider || null,
                default_model: model || null,
              });
            }}
            aria-label="Default Model"
            className="cube-input w-56 py-1.5 text-xs font-medium"
          >
            <option value="">Auto / Environment Default</option>
            {models.map((opt) => {
              const val = `${opt.provider}::${opt.model_name}`;
              return (
                <option key={val} value={val}>
                  {opt.model_name} ({opt.provider_label})
                </option>
              );
            })}
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div>
            <p className="text-xs font-semibold text-[var(--text-05)]">Auto Mode</p>
            <p className="text-[11px] text-[var(--text-03)]">
              Add an Auto option to the model picker that picks the best-fit model for each message.
            </p>
          </div>
          <OnyxSwitch
            label="Toggle Auto Mode"
            checked={Boolean(modelSettings.auto_mode)}
            disabled={updateSettingsMutation.isPending}
            onChange={(next) => handlePatchModelsSettings({ auto_mode: next })}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div>
            <p className="text-xs font-semibold text-[var(--text-05)]">Reasoning Control</p>
            <p className="text-[11px] text-[var(--text-03)]">
              Allow users to override the default model reasoning level per session.
            </p>
          </div>
          <OnyxSwitch
            label="Toggle Reasoning Control"
            checked={Boolean(modelSettings.reasoning_override_enabled)}
            disabled={updateSettingsMutation.isPending}
            onChange={(next) => handlePatchModelsSettings({ reasoning_override_enabled: next })}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div>
            <p className="text-xs font-semibold text-[var(--text-05)]">Temperature Control</p>
            <p className="text-[11px] text-[var(--text-03)]">
              Allow users to override the default model temperature per session.
            </p>
          </div>
          <OnyxSwitch
            label="Toggle Temperature Control"
            checked={Boolean(modelSettings.temperature_override_enabled)}
            disabled={updateSettingsMutation.isPending}
            onChange={(next) => handlePatchModelsSettings({ temperature_override_enabled: next })}
          />
        </div>
      </section>

      {/* Available Providers Section matching Onyx screenshot */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-05)]">Available Providers</h2>
          {providersQuery.isLoading && <Loader2 className="h-4 w-4 animate-spin text-[var(--text-03)]" />}
        </div>

        {configuredProviders.length === 0 && !catalog?.default_provider ? (
          <div className="rounded-xl border border-dashed border-[var(--border-01)] p-6 text-center text-xs text-[var(--text-03)]">
            No custom providers saved yet. Connect a provider below to enable multi-model routing.
          </div>
        ) : (
          <div className="space-y-2">
            {configuredProviders.map((prov) => {
              const meta = getProviderCatalogMeta(prov.provider_type);
              const Icon = meta.icon;
              return (
                <div
                  key={prov.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)]">
                      <Icon className={`h-4 w-4 ${meta.badgeColor}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-[var(--text-05)]">
                          {prov.name}
                        </span>
                        {prov.is_default && (
                          <span className="rounded bg-[var(--theme-primary-01)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                            Default
                          </span>
                        )}
                        <span className="rounded bg-[var(--background-tint-02)] px-1.5 py-0.5 text-[10px] text-[var(--text-03)]">
                          {prov.available_models?.length || 1} model(s)
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-03)]">
                        {meta.subtitle} &bull; {prov.default_model}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!prov.is_default && (
                      <button
                        type="button"
                        onClick={() => handleSetDefaultProvider(prov.id)}
                        className="cube-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setModalState({
                          open: true,
                          providerType: prov.provider_type,
                          existingProvider: prov,
                        })
                      }
                      aria-label={`Configure ${prov.name}`}
                      title="Edit provider configuration"
                      className="rounded-lg p-1.5 text-[var(--text-03)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                    >
                      <Settings className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProvider(prov.id)}
                      aria-label={`Delete ${prov.name}`}
                      title="Remove provider"
                      className="rounded-lg p-1.5 text-[var(--text-03)] hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {configuredProviders.length === 0 && catalog?.default_provider && (
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)]">
                    <Cpu className="h-4 w-4 text-[var(--theme-primary-05)]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[var(--text-05)]">
                        {catalog.default_provider}_chat
                      </span>
                      <span className="rounded bg-[var(--theme-primary-01)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--theme-primary-05)] dark:text-[var(--theme-primary-04)]">
                        Environment Default
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-03)]">
                      {catalog.default_provider} &bull; {catalog.default_model}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setModalState({
                      open: true,
                      providerType: catalog.default_provider,
                      existingProvider: null,
                    })
                  }
                  className="cube-btn-secondary px-3 py-1 text-xs"
                >
                  Customize
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Add Provider 2-Column Grid matching Onyx AI Providers screenshot */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-05)]">Add Provider</h2>
            <p className="text-xs text-[var(--text-03)]">
              CUBE supports both self-hosted models and popular cloud providers.
            </p>
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--text-02)]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search providers..."
              className="cube-input py-1.5 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {primaryCards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-4 py-3 transition-colors hover:border-[var(--border-02)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)]">
                    <Icon className={`h-4 w-4 ${item.badgeColor}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[var(--text-05)]">{item.title}</p>
                    <p className="truncate text-[11px] text-[var(--text-03)]">{item.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setModalState({
                      open: true,
                      providerType: item.id,
                      existingProvider: null,
                    })
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text-04)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                >
                  <span>Connect</span>
                  <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--text-02)]" />
                </button>
              </div>
            );
          })}
        </div>

        {extendedCards.length > 0 && (
          <div className="pt-2">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-02)] uppercase">
              More Gateways &amp; Cloud Routers
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {extendedCards.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-4 py-3 transition-colors hover:border-[var(--border-02)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)]">
                        <Icon className={`h-4 w-4 ${item.badgeColor}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--text-05)]">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-03)]">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setModalState({
                          open: true,
                          providerType: item.id,
                          existingProvider: null,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--text-04)] hover:bg-[var(--background-tint-02)] hover:text-[var(--text-05)]"
                    >
                      <span>Connect</span>
                      <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--text-02)]" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <ProviderSetupModal
        open={modalState.open}
        providerType={modalState.providerType}
        existingProvider={modalState.existingProvider}
        onClose={() =>
          setModalState({ open: false, providerType: null, existingProvider: null })
        }
      />
    </div>
  );
}
