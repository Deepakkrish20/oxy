import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Cpu,
  Loader2,
  Play,
  Shield,
  Terminal,
} from 'lucide-react';
import { researchService } from '@/services/researchService';

const SAMPLE_SNIPPET = `import math, statistics

samples = [12, 18, 25, 31, 44]
print("Mean:", statistics.mean(samples))
print("Sqrt(256):", round(math.sqrt(256)))`;

export function SandboxStatusPage() {
  const [code, setCode] = useState(SAMPLE_SNIPPET);
  const [execResult, setExecResult] = useState(null);
  const [running, setRunning] = useState(false);

  const statusQuery = useQuery({
    queryKey: ['admin', 'sandbox-status'],
    queryFn: () => researchService.getSandboxStatus(),
  });

  const status = statusQuery.data?.data;

  const handleRunTest = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await researchService.executePythonCode({ code });
      setExecResult(res?.data || null);
    } catch (err) {
      setExecResult({
        success: false,
        exit_code: -1,
        stdout: '',
        stderr: err?.message || 'Execution failed.',
        duration_ms: 0,
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-12">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-emerald-400">
          <Terminal className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
            Python Sandbox
          </h1>
          <p className="text-xs text-[var(--text-03)]">
            Inspect AST isolation policy, subprocess timeout limits, and run safe diagnostic snippets.
          </p>
        </div>
      </div>

      {/* Telemetry Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-03)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>Engine State</span>
          </div>
          <div className="mt-1 text-base font-bold text-emerald-400">
            {status?.enabled ? 'Active & Isolated' : 'Loading...'}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-03)]">
            <Cpu className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
            <span>Runtime</span>
          </div>
          <div className="mt-1 truncate text-sm font-bold text-[var(--text-05)]">
            {status?.runtime || 'Python'}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="text-[11px] text-[var(--text-03)]">Execution Timeout</div>
          <div className="mt-1 text-base font-bold text-[var(--text-05)]">
            {status?.timeout_seconds ?? 5}s max
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-4">
          <div className="text-[11px] text-[var(--text-03)]">Isolation Mode</div>
          <div className="mt-1 truncate font-mono text-xs font-semibold text-sky-400">
            {status?.isolation_mode || 'subprocess_ast_isolated'}
          </div>
        </div>
      </div>

      {/* Diagnostic Runner */}
      <form
        onSubmit={handleRunTest}
        className="space-y-3 rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-[var(--shadow-box-01)]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--text-05)]">Interactive Sandbox Runner</h2>
          <button type="submit" disabled={running || !code.trim()} className="cube-btn-primary text-xs">
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            <span>Execute Python</span>
          </button>
        </div>

        <textarea
          rows={7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="cube-input font-mono text-xs"
        />

        {execResult && (
          <div className="rounded-xl border border-[var(--border-01)] bg-[#090d13] p-3 font-mono text-xs">
            <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Status: {execResult.success ? 'Success (exit 0)' : `Blocked / Failed (exit ${execResult.exit_code})`}
              </span>
              <span>{execResult.duration_ms}ms</span>
            </div>
            {execResult.stdout && (
              <pre className="whitespace-pre-wrap text-emerald-300">{execResult.stdout}</pre>
            )}
            {execResult.stderr && (
              <pre className="mt-1 whitespace-pre-wrap text-rose-400">{execResult.stderr}</pre>
            )}
          </div>
        )}
      </form>

      {/* Blocked Modules Policy */}
      <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[var(--text-05)]">
          <Shield className="h-4 w-4 text-amber-400" />
          <span>Blocked System &amp; Network Modules</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(status?.blocked_modules || []).map((mod) => (
            <span
              key={mod}
              className="rounded-md border border-[var(--border-01)] bg-[var(--background-tint-01)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-03)]"
            >
              {mod}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
