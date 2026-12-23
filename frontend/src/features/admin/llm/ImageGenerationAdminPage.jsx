import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Play,
  Save,
} from 'lucide-react';
import {
  useImageGenConfigQuery,
  useTestImageGenConfigMutation,
  useUpdateImageGenConfigMutation,
} from '@/hooks/useLlmQueries';

const PROVIDERS = [
  { id: 'none', label: 'Disabled (None)', hint: 'Image Generation appears disabled in Chat actions.' },
  {
    id: 'pollinations',
    label: 'Pollinations (Zero-Key Free)',
    hint: 'Free zero-API-key image generation ready immediately for testing.',
  },
  {
    id: 'automatic1111',
    label: 'Local Automatic1111 / SD WebUI',
    hint: 'Self-hosted Stable Diffusion API at http://localhost:7860.',
  },
  {
    id: 'openai',
    label: 'OpenAI Images (DALL-E 3 / GPT-Image-1)',
    hint: 'Requires an OpenAI API key.',
  },
  {
    id: 'openai_compatible',
    label: 'OpenAI-Compatible Image Endpoint',
    hint: 'Custom Base URL + API key supporting /v1/images/generations.',
  },
];

export function ImageGenerationAdminPage() {
  const configQuery = useImageGenConfigQuery();
  const updateMutation = useUpdateImageGenConfigMutation();
  const testMutation = useTestImageGenConfigMutation();

  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState('none');
  const [model, setModel] = useState('dall-e-3');
  const [baseUrl, setBaseUrl] = useState('');
  const [defaultSize, setDefaultSize] = useState('1024x1024');
  const [apiKey, setApiKey] = useState('');
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    const cfg = configQuery.data?.data;
    if (!cfg) return;
    setEnabled(Boolean(cfg.enabled));
    setProvider(cfg.provider || 'none');
    setModel(cfg.model || 'dall-e-3');
    setBaseUrl(cfg.base_url || '');
    setDefaultSize(cfg.default_size || '1024x1024');
  }, [configQuery.data]);

  const savedCfg = configQuery.data?.data;
  const needsKey = provider === 'openai' || provider === 'openai_compatible';
  const needsBaseUrl = provider === 'automatic1111' || provider === 'openai_compatible';

  const handleSave = async (e) => {
    e.preventDefault();
    setBanner(null);
    try {
      const payload = {
        enabled: provider === 'none' ? false : enabled,
        provider,
        model: model.trim() || 'dall-e-3',
        base_url: baseUrl.trim(),
        default_size: defaultSize,
      };
      if (apiKey.trim()) {
        payload.api_key = apiKey.trim();
      }
      await updateMutation.mutateAsync(payload);
      setApiKey('');
      setBanner({ type: 'success', text: 'Image Generation configuration saved.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.detail || 'Failed to save Image Generation settings.',
      });
    }
  };

  const handleTest = async () => {
    setBanner(null);
    try {
      const res = await testMutation.mutateAsync({
        provider,
        base_url: baseUrl.trim() || null,
        api_key: apiKey.trim() || null,
      });
      const out = res?.data;
      setBanner({
        type: out?.healthy ? 'success' : 'error',
        text: out?.message || 'Connectivity test completed.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.detail || 'Image Generation connectivity test failed.',
      });
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <ImageIcon className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
            Image Generation
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Enable and configure an image synthesis provider for the Chat Actions menu.
          </p>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
          }`}
        >
          {banner.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {configQuery.isLoading ? (
        <div className="flex h-44 items-center justify-center rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--text-03)]" />
        </div>
      ) : (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-01)] pb-4">
            <div>
              <div className="text-xs font-semibold text-[var(--text-05)]">
                Enable Image Generation Action
              </div>
              <p className="text-[11px] text-[var(--text-03)]">
                Allow workspace members to toggle Image Generation inside the Chat composer actions menu.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((prev) => !prev)}
              className={`relative h-5 w-9 rounded-full transition-colors ${
                enabled ? 'bg-[var(--theme-primary-05)]' : 'bg-[var(--background-neutral-02)]'
              }`}
            >
              <span
                className={`block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                  enabled ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[var(--text-05)]">Image Provider</span>
              <select
                value={provider}
                onChange={(e) => {
                  const val = e.target.value;
                  setProvider(val);
                  if (val !== 'none' && !enabled) setEnabled(true);
                }}
                className="cube-input text-xs"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--text-03)]">
                {PROVIDERS.find((p) => p.id === provider)?.hint}
              </p>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[var(--text-05)]">Default Resolution</span>
              <select
                value={defaultSize}
                onChange={(e) => setDefaultSize(e.target.value)}
                className="cube-input text-xs"
              >
                <option value="1024x1024">Square (1024×1024)</option>
                <option value="1792x1024">Landscape (1792×1024)</option>
                <option value="1024x1792">Portrait (1024×1792)</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-semibold text-[var(--text-05)]">Model Identifier</span>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="dall-e-3"
                className="cube-input text-xs"
              />
            </label>

            {needsBaseUrl && (
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold text-[var(--text-05)]">API Base URL</span>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={
                    provider === 'automatic1111'
                      ? 'http://localhost:7860'
                      : 'https://api.openai.com/v1'
                  }
                  className="cube-input text-xs"
                />
              </label>
            )}

            {needsKey && (
              <label className="space-y-1.5 text-xs sm:col-span-2">
                <span className="font-semibold text-[var(--text-05)]">
                  API Key {savedCfg?.masked_api_key ? `(Saved: ${savedCfg.masked_api_key})` : ''}
                </span>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter new API key (leave blank to keep stored key)"
                  className="cube-input text-xs"
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-01)] pt-4">
            <button
              type="button"
              onClick={handleTest}
              disabled={testMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-01)] px-3.5 py-2 text-xs font-medium text-[var(--text-04)] hover:text-[var(--text-05)]"
            >
              {testMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>Test Connection</span>
            </button>

            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--theme-primary-05)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {updateMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
