import { useEffect, useRef, useState } from 'react';
import { Check, Cpu, PlusCircle, SlidersHorizontal, Sparkles, X } from 'lucide-react';

export const MAX_SELECTED_MODELS = 3;

const REASONING_LEVELS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
];

export function MultiModelSelector({
  models = [],
  selectedModelKeys = [],
  onChangeSelectedModels,
  temperature = 0.2,
  onChangeTemperature,
  reasoningEffort = 'medium',
  onChangeReasoningEffort,
  allowTemperatureControl = true,
  allowReasoningControl = true,
  autoModeEnabled = false,
  disabled = false,
}) {
  const [openMode, setOpenMode] = useState(null); // null | 'add' | number (replace index)
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (openMode === null) return;
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpenMode(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMode]);

  const activeKeys = selectedModelKeys.length > 0 ? selectedModelKeys : [''];

  const resolveModelLabel = (key) => {
    if (!key) {
      if (models.length > 0) {
        return models[0].model_name;
      }
      return 'Default Model';
    }
    const found = models.find((m) => `${m.provider}::${m.model_name}` === key);
    if (found) return found.model_name;
    const [, name] = key.split('::');
    return name || key;
  };

  const handlePickModel = (optionKey) => {
    if (openMode === 'add') {
      const cleaned = selectedModelKeys.filter(Boolean);
      if (!cleaned.includes(optionKey) && cleaned.length < MAX_SELECTED_MODELS) {
        onChangeSelectedModels?.([...cleaned, optionKey]);
      }
    } else if (typeof openMode === 'number') {
      const next = [...activeKeys];
      next[openMode] = optionKey;
      const deduped = Array.from(new Set(next.filter((k) => k !== '' || next.length === 1)));
      onChangeSelectedModels?.(deduped[0] === '' && deduped.length === 1 ? [] : deduped);
    }
    setOpenMode(null);
    setSearchTerm('');
  };

  const handleRemovePill = (index) => {
    const next = activeKeys.filter((_, idx) => idx !== index).filter(Boolean);
    onChangeSelectedModels?.(next);
  };

  const filteredModels = models.filter((m) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      m.model_name.toLowerCase().includes(q) || (m.provider_label || '').toLowerCase().includes(q)
    );
  });

  const canAddAnother =
    selectedModelKeys.filter(Boolean).length > 0 &&
    selectedModelKeys.filter(Boolean).length < MAX_SELECTED_MODELS &&
    models.length > 1;

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-1">
      {activeKeys.map((key, idx) => (
        <div
          key={`${key || 'default'}-${idx}`}
          className="inline-flex items-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[11px] font-medium text-[var(--text-04)]"
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => setOpenMode((prev) => (prev === idx ? null : idx))}
            title="Select model, reasoning depth, and temperature"
            className="inline-flex h-7 items-center gap-1.5 px-2 transition-colors hover:text-[var(--text-05)] disabled:opacity-50"
          >
            <Cpu className="h-3 w-3 text-[var(--theme-primary-05)]" />
            <span className="max-w-[125px] truncate">{resolveModelLabel(key)}</span>
          </button>
          {activeKeys.length > 1 && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => handleRemovePill(idx)}
              aria-label="Remove model"
              className="mr-1 rounded p-0.5 text-[var(--text-02)] hover:bg-[var(--background-tint-03)] hover:text-[var(--text-05)]"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
      ))}

      {canAddAnother && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpenMode((prev) => (prev === 'add' ? null : 'add'))}
          title="Compare up to 3 models side-by-side"
          aria-label="Add comparison model"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-03)] hover:border-[var(--border-02)] hover:text-[var(--text-05)]"
        >
          <PlusCircle className="h-3.5 w-3.5" />
        </button>
      )}

      {openMode !== null && (
        <div className="cube-surface-elevated absolute right-0 bottom-9 z-40 w-72 rounded-2xl p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-05)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary-05)]" />
              {openMode === 'add' ? 'Add Comparison Model' : 'Model & Generation'}
            </span>
            <span className="text-[10px] text-[var(--text-02)]">
              {selectedModelKeys.length || 1}/{MAX_SELECTED_MODELS}
            </span>
          </div>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter models..."
            className="cube-input mb-2 py-1.5 text-xs"
          />

          <div className="max-h-40 space-y-0.5 overflow-y-auto pr-0.5">
            {openMode !== 'add' && (
              <button
                type="button"
                onClick={() => handlePickModel('')}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                  activeKeys[openMode] === ''
                    ? 'bg-[var(--theme-primary-01)] font-semibold text-[var(--theme-primary-05)]'
                    : 'text-[var(--text-04)] hover:bg-[var(--background-tint-02)]'
                }`}
              >
                <span>{autoModeEnabled ? 'Auto (Best Fit)' : 'Workspace Default'}</span>
                {activeKeys[openMode] === '' && <Check className="h-3.5 w-3.5" />}
              </button>
            )}
            {filteredModels.map((opt) => {
              const optionKey = `${opt.provider}::${opt.model_name}`;
              const isSelected = activeKeys.includes(optionKey);
              return (
                <button
                  key={optionKey}
                  type="button"
                  onClick={() => handlePickModel(optionKey)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    isSelected
                      ? 'bg-[var(--theme-primary-01)] font-semibold text-[var(--theme-primary-05)]'
                      : 'text-[var(--text-04)] hover:bg-[var(--background-tint-02)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{opt.model_name}</p>
                    <p className="text-[10px] text-[var(--text-02)]">{opt.provider_label}</p>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
            {filteredModels.length === 0 && (
              <p className="py-3 text-center text-[11px] text-[var(--text-02)]">
                No matching models
              </p>
            )}
          </div>

          {(allowTemperatureControl || allowReasoningControl) && (
            <div className="mt-3 space-y-2.5 border-t border-[var(--border-01)] pt-2.5">
              {allowTemperatureControl && (
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--text-03)]">
                    <span className="inline-flex items-center gap-1">
                      <SlidersHorizontal className="h-3 w-3" />
                      Temperature
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-05)]">
                      {temperature.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => onChangeTemperature?.(Number(e.target.value))}
                    aria-label="Sampling temperature"
                    className="w-full accent-[var(--theme-primary-05)]"
                  />
                </div>
              )}

              {allowReasoningControl && (
                <div>
                  <p className="mb-1 text-[11px] text-[var(--text-03)]">Reasoning Depth</p>
                  <div className="grid grid-cols-3 gap-1">
                    {REASONING_LEVELS.map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => onChangeReasoningEffort?.(lvl.id)}
                        className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                          reasoningEffort === lvl.id
                            ? 'bg-[var(--theme-primary-05)] text-white'
                            : 'bg-[var(--background-tint-02)] text-[var(--text-03)] hover:text-[var(--text-05)]'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
