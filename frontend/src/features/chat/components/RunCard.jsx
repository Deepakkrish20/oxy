import { useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Loader2,
  Sparkles,
  Terminal,
} from 'lucide-react';

function renderStepIcon(step) {
  if (step.status === 'running') {
    return <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[var(--theme-primary-05)]" />;
  }
  if (step.status === 'error') {
    return <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />;
  }
  if (step.kind === 'research_plan') {
    return <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />;
  }
  if (step.kind === 'research_agent') {
    return <Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-04)]" />;
  }
  if (String(step.id || '').includes('python') || String(step.label || '').includes('python')) {
    return <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />;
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
  const lastDurationMs =
    [...steps].reverse().find((s) => typeof s.duration_ms === 'number')?.duration_ms ?? null;
  const durationLabel = lastDurationMs !== null ? `${(lastDurationMs / 1000).toFixed(1)}s` : '';

  const headerText = isStreaming
    ? hasResearch
      ? 'Running Deep Research subagents & synthesis...'
      : 'Working through context & synthesis...'
    : `${hasResearch ? 'Deep Research completed' : 'Completed'} (${steps.length} ${
        steps.length === 1 ? 'step' : 'steps'
      })${durationLabel ? ` • ${durationLabel}` : ''}${modelLabel ? ` • ${modelLabel}` : ''}`;

  return (
    <div className="mb-2.5 overflow-hidden rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[11px] font-medium text-[var(--text-03)] transition-colors hover:text-[var(--text-05)]"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {isStreaming ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--theme-primary-05)]" />
          ) : hasResearch ? (
            <GitBranch className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-05)]" />
          )}
          <span className="truncate">{headerText}</span>
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-02)]" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-02)]" />
        )}
      </button>

      {(expanded || isStreaming) && steps.length > 0 && (
        <div className="space-y-2 border-t border-[var(--border-01)] px-3 py-2.5 text-[11px]">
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
