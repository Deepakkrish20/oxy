import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Palette, Save } from 'lucide-react';
import {
  useAdminBrandingQuery,
  useUpdateAdminBrandingMutation,
} from '@/hooks/useLlmQueries';
import { ACCENT_PRESETS, applyWorkspaceAccent } from './themePresets';

export function AdminThemePage() {
  const brandingQuery = useAdminBrandingQuery();
  const updateMutation = useUpdateAdminBrandingMutation();

  const [workspaceName, setWorkspaceName] = useState('CUBE');
  const [greetingText, setGreetingText] = useState('How can I help your team today?');
  const [accentPreset, setAccentPreset] = useState('cobalt');
  const [logoBadgeText, setLogoBadgeText] = useState('CUBE');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const b = brandingQuery.data?.data;
    if (b) {
      setWorkspaceName(b.workspace_name || 'CUBE');
      setGreetingText(b.greeting_text || 'How can I help your team today?');
      setAccentPreset(b.accent_preset || 'cobalt');
      setLogoBadgeText(b.logo_badge_text || 'CUBE');
    }
  }, [brandingQuery.data]);

  const handleSave = async (e) => {
    e.preventDefault();
    setNotice('');
    await updateMutation.mutateAsync({
      workspace_name: workspaceName.trim() || 'CUBE',
      greeting_text: greetingText.trim() || 'How can I help your team today?',
      accent_preset: accentPreset,
      logo_badge_text: logoBadgeText.trim() || 'CUBE',
    });
    applyWorkspaceAccent(accentPreset);
    setNotice('Workspace branding and accent palette updated.');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
          <Palette className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
            Appearance &amp; Branding
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Customize your CUBE workspace name, greeting headline, and interactive accent color.
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-6 shadow-[var(--shadow-box-01)]"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Workspace Name
            </label>
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="cube-input text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
              Sidebar Badge Label
            </label>
            <input
              type="text"
              maxLength={16}
              value={logoBadgeText}
              onChange={(e) => setLogoBadgeText(e.target.value)}
              className="cube-input text-xs"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
            Empty Chat Greeting Headline
          </label>
          <input
            type="text"
            value={greetingText}
            onChange={(e) => setGreetingText(e.target.value)}
            className="cube-input text-xs"
          />
        </div>

        <div>
          <span className="mb-2 block text-xs font-semibold text-[var(--text-04)]">
            Primary Accent Palette
          </span>
          <div className="grid gap-2.5 sm:grid-cols-5">
            {ACCENT_PRESETS.map((preset) => {
              const selected = accentPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAccentPreset(preset.id);
                    applyWorkspaceAccent(preset.id);
                  }}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/12'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)]/40 hover:border-[var(--border-02)]'
                  }`}
                >
                  <span
                    style={{ backgroundColor: preset.primary }}
                    className="h-5 w-5 rounded-full shadow-xs"
                  />
                  <span className="text-xs font-semibold text-[var(--text-05)]">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--border-01)] pt-4">
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="cube-btn-primary text-xs"
          >
            {updateMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Branding</span>
          </button>
        </div>
      </form>
    </div>
  );
}
