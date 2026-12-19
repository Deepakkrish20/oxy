import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Loader2,
  Play,
  Terminal,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { researchService } from '@/services/researchService';

export function ArtifactViewerPage() {
  const { messageId, artifactIndex } = useParams();
  const [viewMode, setViewMode] = useState('auto');
  const [copied, setCopied] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [running, setRunning] = useState(false);

  const artifactQuery = useQuery({
    queryKey: ['research', 'artifact', messageId, artifactIndex],
    queryFn: () => researchService.getMessageArtifact(messageId, Number(artifactIndex || 1)),
    enabled: Boolean(messageId && artifactIndex),
  });

  const artifact = artifactQuery.data?.data;

  const isHtmlOrSvg =
    artifact && (artifact.language === 'html' || artifact.language === 'htm' || artifact.language === 'svg');
  const isPython = artifact && (artifact.language === 'python' || artifact.language === 'py');
  const effectiveMode =
    viewMode === 'auto' ? (isHtmlOrSvg ? 'preview' : 'code') : viewMode;

  const handleCopy = async () => {
    if (!artifact?.code) return;
    try {
      await navigator.clipboard.writeText(artifact.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard refusal.
    }
  };

  const handleDownload = () => {
    if (!artifact) return;
    const blob = new Blob([artifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cube-artifact-${artifact.artifact_index}.${artifact.language || 'txt'}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRunPython = async () => {
    if (!artifact?.code) return;
    setRunning(true);
    try {
      const res = await researchService.executePythonCode({ code: artifact.code });
      setRunResult(res?.data || null);
    } catch (err) {
      setRunResult({
        success: false,
        exit_code: -1,
        stdout: '',
        stderr: err?.message || 'Execution failed',
        duration_ms: 0,
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to={ROUTES.CHAT} className="cube-btn-secondary px-3 py-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Chat</span>
          </Link>
          <div className="flex items-center gap-2">
            <FileCode2 className="h-5 w-5 text-[var(--theme-primary-04)]" />
            <h1 className="text-lg font-bold text-[var(--text-05)]">
              {artifact?.title || 'Artifact Viewer'}
            </h1>
          </div>
        </div>

        {artifact && (
          <div className="flex flex-wrap items-center gap-2">
            {isHtmlOrSvg && (
              <button
                type="button"
                onClick={() => setViewMode(effectiveMode === 'preview' ? 'code' : 'preview')}
                className="cube-btn-secondary text-xs"
              >
                {effectiveMode === 'preview' ? (
                  <>
                    <Code2 className="h-3.5 w-3.5" />
                    <span>View Code</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 text-sky-400" />
                    <span>Live Preview</span>
                  </>
                )}
              </button>
            )}

            {isPython && (
              <button
                type="button"
                disabled={running}
                onClick={handleRunPython}
                className="cube-btn-primary text-xs"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>Run in Python Sandbox</span>
              </button>
            )}

            <button type="button" onClick={handleCopy} className="cube-btn-secondary text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button type="button" onClick={handleDownload} className="cube-btn-secondary text-xs">
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>
        )}
      </div>

      {artifactQuery.isLoading ? (
        <div className="cube-surface flex items-center justify-center p-12 text-xs text-[var(--text-03)]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span>Loading artifact...</span>
        </div>
      ) : artifactQuery.isError || !artifact ? (
        <div className="cube-surface p-10 text-center text-xs text-rose-300">
          {artifactQuery.error?.message || 'Artifact could not be found or is inaccessible.'}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border-01)] bg-[#0d1117] text-zinc-100 shadow-[var(--shadow-box-01)]">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#161b22] px-4 py-2 text-xs text-zinc-300">
            <span className="font-mono uppercase">{artifact.language}</span>
            <span>{artifact.line_count} lines</span>
          </div>

          {effectiveMode === 'preview' && isHtmlOrSvg ? (
            <iframe
              title={artifact.title}
              sandbox="allow-scripts"
              srcDoc={
                artifact.language === 'svg'
                  ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#09090b;">${artifact.code}</body></html>`
                  : artifact.code
              }
              className="h-[65vh] w-full bg-white"
            />
          ) : (
            <pre className="max-h-[65vh] overflow-auto p-4 font-mono text-xs leading-relaxed">
              <code>{artifact.code}</code>
            </pre>
          )}

          {runResult && (
            <div className="border-t border-white/10 bg-[#090d13] p-4 font-mono text-xs">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                  <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    Sandbox {runResult.success ? 'Succeeded' : `Failed (exit ${runResult.exit_code})`}
                  </span>
                </span>
                <span className="text-zinc-500">{runResult.duration_ms}ms</span>
              </div>
              {runResult.stdout && (
                <pre className="whitespace-pre-wrap text-emerald-300">{runResult.stdout}</pre>
              )}
              {runResult.stderr && (
                <pre className="mt-1 whitespace-pre-wrap text-rose-400">{runResult.stderr}</pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
