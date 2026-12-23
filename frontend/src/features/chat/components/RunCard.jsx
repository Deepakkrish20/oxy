import { useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronsUpDown,
  GitBranch,
  Loader2,
  Terminal,
  Zap,
} from 'lucide-react';

function renderStepIcon(step) {
  if (step.status === 'running') {
    return (
      <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[var(--theme-primary-05)]" />
    );
  }
  if (step.status === 'error') {
    return <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />;
  }
  if (step.kind === 'research_plan') {
    return <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />;
  }
  if (step.kind === 'research_agent') {
    return <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-04)]" />;
  }
  if (String(step.id || '').includes('python') || String(step.label || '').includes('python')) {
    return <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />;
  }
  return <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />;
}

export function RunCard({ steps = [], isStreaming = false, modelLabel = '' }) {
  const [expanded, setExpanded] = useState(false);

  if (!isStreaming && (!Array.isArray(steps) || steps.length === 0)) {
    return null;
  }

  const hasResearch = steps.some(
    (s) => s.kind === 'research_plan' || s.kind === 'research_agent'
  );
  const totalDurationMs = steps.reduce(
    (sum, s) => (typeof s.duration_ms === 'number' ? sum + s.duration_ms : sum),
    0
  );
  const durationSec = totalDurationMs > 0 ? Math.max(1, Math.round(totalDurationMs / 1000)) : null;

  const leftLabel = isStreaming
    ? hasResearch
      ? 'Researching...'
      : 'Thinking...'
    : hasResearch
      ? `Researched${durationSec ? ` for ${durationSec}s` : ''}`
      : durationSec
        ? `Thought for ${durationSec}s`
        : 'Thought';

  const stepCountLabel =
    steps.length > 0 ? `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}` : '';

  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={() => steps.length > 0 && setExpanded((prev) => !prev)}
        title={modelLabel ? `Model: ${modelLabel}` : 'Toggle execution steps'}
        className={`flex w-full items-center justify-between gap-3 rounded-lg py-1 text-left text-[12px] text-[var(--text-03)] transition-colors ${
          steps.length > 0 ? 'hover:text-[var(--text-05)]' : 'cursor-default'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text-04)]">
          {isStreaming ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--theme-primary-05)]" />
          ) : hasResearch ? (
            <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-05)]" />
          ) : (
            <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--text-04)]" />
          )}
          <span className={isStreaming ? 'animate-pulse truncate' : 'truncate'}>{leftLabel}</span>
        </span>

        {stepCountLabel && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--text-02)]">
            <span>{stepCountLabel}</span>
            <ChevronsUpDown className="h-3 w-3 opacity-80" />
          </span>
        )}
      </button>

      {expanded && steps.length > 0 && (
        <div className="mt-1.5 space-y-2 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-2.5 text-[11px]">
          {steps.map((step, idx) => (
            <div key={step.id || idx} className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  {renderStepIcon(step)}
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-05)]">{step.label}</p>
                    {step.detail && (
                      <p className="line-clamp-2 text-[10px] text-[var(--text-03)]">{step.detail}</p>
                    )}
                  </div>
                </div>
                {typeof step.duration_ms === 'number' && (
                  <span className="shrink-0 font-mono text-[10px] text-[var(--text-02)]">
                    {step.duration_ms}ms
                  </span>
                )}
              </div>

              {step.plan_markdown && (
                <pre className="ml-5 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-2 font-sans text-[10px] leading-relaxed whitespace-pre-wrap text-[var(--text-04)]">
                  {step.plan_markdown}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
