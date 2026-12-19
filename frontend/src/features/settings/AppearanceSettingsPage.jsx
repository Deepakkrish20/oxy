import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Monitor, Moon, Palette, Save, Sparkles, Sun } from 'lucide-react';
import {
  useUpdateUserPreferencesMutation,
  useUserPreferencesQuery,
} from '@/hooks/useAuthQueries';
import { useAppStore } from '@/store/useAppStore';

const THEME_OPTIONS = [
  { id: 'light', label: 'Warm Light', description: 'Soft stone surfaces for daylight workspaces', icon: Sun },
  { id: 'dark', label: 'Matte Obsidian', description: 'Low-glare charcoal & obsidian contrast', icon: Moon },
  { id: 'auto', label: 'System Auto', description: 'Follow your operating system appearance', icon: Monitor },
];

const WIDTH_OPTIONS = [
  { id: 'standard', label: 'Standard (760px)', description: 'Focused editorial reading column' },
  { id: 'wide', label: 'Wide (1040px)', description: 'Expanded canvas for tables & code diffs' },
];

const INTERFACE_FONTS = [
  { id: 'inter', label: 'Inter / Geometric Sans' },
  { id: 'system', label: 'System Native UI' },
  { id: 'mono', label: 'Technical Monospace' },
];

const RESPONSE_FONTS = [
  { id: 'sans', label: 'Clean Sans-Serif' },
  { id: 'serif', label: 'Editorial Serif' },
  { id: 'mono', label: 'Code Monospace' },
];

export function AppearanceSettingsPage() {
  const storeTheme = useAppStore((s) => s.theme);
  const setStoreTheme = useAppStore((s) => s.setTheme);

  const prefsQuery = useUserPreferencesQuery();
  const updateMutation = useUpdateUserPreferencesMutation();

  const [themePref, setThemePref] = useState(storeTheme || 'dark');
  const [transcriptWidth, setTranscriptWidth] = useState('standard');
  const [interfaceFont, setInterfaceFont] = useState('inter');
  const [responseFont, setResponseFont] = useState('sans');
  const [smoothStreaming, setSmoothStreaming] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const prefs = prefsQuery.data?.data;
    if (!prefs) return;
    setThemePref(prefs.theme || storeTheme || 'dark');
    setTranscriptWidth(prefs.transcript_width || 'standard');
    setInterfaceFont(prefs.interface_font || 'inter');
    setResponseFont(prefs.response_font || 'sans');
    setSmoothStreaming(prefs.smooth_streaming ?? true);
  }, [prefsQuery.data, storeTheme]);

  const resolveEffectiveTheme = (choice) => {
    if (choice !== 'auto') return choice;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  };

  const handleSelectTheme = (choice) => {
    setThemePref(choice);
    setStoreTheme(resolveEffectiveTheme(choice));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setNotice('');
    setErrorMessage('');
    try {
      await updateMutation.mutateAsync({
        theme: themePref,
        transcript_width: transcriptWidth,
        interface_font: interfaceFont,
        response_font: responseFont,
        smooth_streaming: smoothStreaming,
      });
      setStoreTheme(resolveEffectiveTheme(themePref));
      setNotice('Appearance & reading preferences saved.');
    } catch (err) {
      setErrorMessage(err?.response?.data?.detail || 'Could not save appearance preferences.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <Palette className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
            Appearance &amp; Preferences
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Customize workspace theme mode, transcript column width, typography, and streaming cadence.
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-05)]">Theme Mode</h2>
            <p className="text-xs text-[var(--text-03)]">
              Switch immediately between Warm Light, Matte Obsidian Dark, or OS automatic matching.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = themePref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectTheme(opt.id)}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/10'
                      : 'border-[var(--border-01)] bg-[var(--background-neutral-01)] hover:border-[var(--text-02)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Icon className={`h-4 w-4 ${active ? 'text-[var(--theme-primary-05)]' : 'text-[var(--text-03)]'}`} />
                    {active && (
                      <span className="rounded-full bg-[var(--theme-primary-05)] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-05)]">{opt.label}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-03)]">{opt.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-05)]">Transcript Layout &amp; Typography</h2>
            <p className="text-xs text-[var(--text-03)]">
              Adjust how chat threads, code blocks, and cited answers render in the conversation pane.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {WIDTH_OPTIONS.map((opt) => {
              const active = transcriptWidth === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTranscriptWidth(opt.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/10'
                      : 'border-[var(--border-01)] bg-[var(--background-neutral-01)]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[var(--text-05)]">{opt.label}</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-03)]">{opt.description}</div>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-04)]">Interface Font</span>
              <select
                value={interfaceFont}
                onChange={(e) => setInterfaceFont(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-3 py-2 text-xs text-[var(--text-05)] focus:border-[var(--theme-primary-05)] focus:outline-none"
              >
                {INTERFACE_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-04)]">AI Response Font</span>
              <select
                value={responseFont}
                onChange={(e) => setResponseFont(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-3 py-2 text-xs text-[var(--text-05)] focus:border-[var(--theme-primary-05)] focus:outline-none"
              >
                {RESPONSE_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-01)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[var(--theme-primary-05)]" />
              <div>
                <div className="text-xs font-semibold text-[var(--text-05)]">Smooth Token Streaming</div>
                <div className="text-[11px] text-[var(--text-03)]">
                  Buffer incoming tokens smoothly during SSE streaming responses.
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={smoothStreaming}
              onClick={() => setSmoothStreaming((prev) => !prev)}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                smoothStreaming ? 'bg-[var(--theme-primary-05)]' : 'bg-[var(--background-neutral-02)]'
              }`}
            >
              <span
                className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                  smoothStreaming ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={updateMutation.isPending || prefsQuery.isLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary-05)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {updateMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Appearance</span>
          </button>
        </div>
      </form>
    </div>
  );
}
