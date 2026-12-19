export const ACCENT_PRESETS = [
  { id: 'cobalt', label: 'Cobalt Blue', primary: '#2563eb', soft: '#60a5fa' },
  { id: 'indigo', label: 'Electric Indigo', primary: '#4f46e5', soft: '#818cf8' },
  { id: 'emerald', label: 'Emerald Mint', primary: '#059669', soft: '#34d399' },
  { id: 'amber', label: 'Warm Amber', primary: '#d97706', soft: '#fbbf24' },
  { id: 'rose', label: 'Crimson Rose', primary: '#e11d48', soft: '#fb7185' },
];

export function applyWorkspaceAccent(presetId) {
  if (typeof document === 'undefined') return;
  const preset = ACCENT_PRESETS.find((p) => p.id === presetId) || ACCENT_PRESETS[0];
  document.documentElement.style.setProperty('--theme-primary-05', preset.primary);
  document.documentElement.style.setProperty('--theme-primary-04', preset.soft);
}
