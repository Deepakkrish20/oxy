import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  Layers,
  Loader2,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useIndexSettingsQuery,
  useReindexAllDocumentsMutation,
  useUpdateIndexSettingsMutation,
} from '@/hooks/useDocumentAdminQueries';

const DEFAULT_CONFIG = {
  chunk_size_chars: 1000,
  chunk_overlap_chars: 200,
  vector_quantization: 'none',
  multipass_indexing: false,
  contextual_rag_enabled: false,
  image_captioning_enabled: false,
  hybrid_alpha: 0.7,
  use_reranker_default: true,
  embedding_rate_limit_rpm: 0,
};

const QUANTIZATION_OPTIONS = [
  {
    value: 'none',
    title: 'Full Precision (FP32)',
    desc: 'Maximum cosine recall across pgvector HNSW indexes.',
  },
  {
    value: 'fp16',
    title: 'Half Precision (FP16)',
    desc: '50% smaller vector memory footprint with minimal recall trade-off.',
  },
  {
    value: 'int8',
    title: 'Scalar Quantized (INT8)',
    desc: '75% storage savings for massive enterprise document corpora.',
  },
];

function SettingSwitchRow({ title, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 px-3.5 py-3">
      <div>
        <div className="text-xs font-semibold text-[var(--text-05)]">{title}</div>
        <div className="mt-0.5 text-[11px] text-[var(--text-03)]">{description}</div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--theme-primary-05)]"
      />
    </label>
  );
}

export function IndexSettingsPage() {
  const settingsQuery = useIndexSettingsQuery();
  const updateMutation = useUpdateIndexSettingsMutation();
  const reindexAllMutation = useReindexAllDocumentsMutation();

  const savedConfig = settingsQuery.data?.data?.config;
  const telemetry = settingsQuery.data?.data?.telemetry;

  const [draft, setDraft] = useState(DEFAULT_CONFIG);
  const [confirmReindex, setConfirmReindex] = useState(false);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (savedConfig) {
      setDraft({ ...DEFAULT_CONFIG, ...savedConfig });
    }
  }, [savedConfig]);

  const isDirty = useMemo(() => {
    if (!savedConfig) return false;
    return JSON.stringify(draft) !== JSON.stringify({ ...DEFAULT_CONFIG, ...savedConfig });
  }, [draft, savedConfig]);

  const updateField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (Number(draft.chunk_overlap_chars) >= Number(draft.chunk_size_chars)) {
      setBanner({ type: 'error', text: 'Chunk overlap must be smaller than chunk size.' });
      return;
    }
    try {
      await updateMutation.mutateAsync({
        ...draft,
        chunk_size_chars: Number(draft.chunk_size_chars),
        chunk_overlap_chars: Number(draft.chunk_overlap_chars),
        hybrid_alpha: Number(draft.hybrid_alpha),
        embedding_rate_limit_rpm: Number(draft.embedding_rate_limit_rpm || 0),
      });
      setBanner({ type: 'success', text: 'Index and retrieval settings saved.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to save index settings.',
      });
    }
  };

  const handleReindexWorkspace = async (failedOnly = false) => {
    if (!failedOnly && !confirmReindex) {
      setConfirmReindex(true);
      return;
    }
    try {
      const res = await reindexAllMutation.mutateAsync({
        includeIndexed: !failedOnly,
        failedOnly,
      });
      setConfirmReindex(false);
      const count = res?.data?.queued_count ?? 0;
      setBanner({
        type: 'success',
        text: `Queued ${count} document(s) for background re-indexing.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || err?.message || 'Failed to start workspace re-index.',
      });
    }
  };

  const totalDocs = telemetry?.total_documents ?? 0;
  const indexedDocs = telemetry?.indexed_documents ?? 0;
  const pendingDocs = telemetry?.pending_documents ?? 0;
  const progressPct = totalDocs > 0 ? Math.round((indexedDocs / totalDocs) * 100) : 100;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      {/* Header matching Onyx IndexSettingsPage */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] text-[var(--theme-primary-05)]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-05)]">
              Index Settings
            </h1>
            <p className="text-xs text-[var(--text-03)]">
              Manage pgvector embeddings, quantization, text chunking windows, hybrid retrieval scoring, and rate limits.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={!isDirty || updateMutation.isPending}
          className="cube-btn-primary text-xs disabled:opacity-50"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{isDirty ? 'Save Settings' : 'All Changes Saved'}</span>
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            banner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Reindex Progress & Workspace Corpus Telemetry Banner (Onyx ReindexProgressBanner) */}
      <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5 shadow-[var(--shadow-box-01)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[var(--text-05)]">
                Workspace Vector Index Status
              </h2>
              {pendingDocs > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-400">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Re-indexing ({pendingDocs} queued)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Index Synchronized</span>
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--text-03)]">
              Changes to chunking windows take effect on new uploads and re-indexed documents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(telemetry?.failed_documents ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => handleReindexWorkspace(true)}
                disabled={reindexAllMutation.isPending}
                className="cube-btn-secondary text-xs text-rose-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Failed ({telemetry.failed_documents})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleReindexWorkspace(false)}
              onBlur={() => setConfirmReindex(false)}
              disabled={reindexAllMutation.isPending || totalDocs === 0}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                confirmReindex
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                  : 'border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--text-04)] hover:text-[var(--text-05)]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw
                  className={`h-3.5 w-3.5 ${reindexAllMutation.isPending ? 'animate-spin' : ''}`}
                />
                {confirmReindex ? 'Click Again to Confirm Full Re-index' : 'Re-index All Docs'}
              </span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
            <div className="text-[11px] text-[var(--text-03)]">Documents</div>
            <div className="mt-1 text-lg font-bold text-[var(--text-05)]">{totalDocs}</div>
          </div>
          <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
            <div className="text-[11px] text-[var(--text-03)]">Indexed</div>
            <div className="mt-1 text-lg font-bold text-emerald-400">{indexedDocs}</div>
          </div>
          <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
            <div className="text-[11px] text-[var(--text-03)]">Queued</div>
            <div className="mt-1 text-lg font-bold text-sky-400">{pendingDocs}</div>
          </div>
          <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
            <div className="text-[11px] text-[var(--text-03)]">Hidden</div>
            <div className="mt-1 text-lg font-bold text-[var(--text-04)]">
              {telemetry?.hidden_documents ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
            <div className="text-[11px] text-[var(--text-03)]">pgvector Chunks</div>
            <div className="mt-1 text-lg font-bold text-[var(--theme-primary-04)]">
              {(telemetry?.total_chunks ?? 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--background-tint-02)]">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-[var(--theme-primary-05)] transition-all"
          />
        </div>
      </section>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Active Embedding Engine & Vector Precision Card */}
        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--theme-primary-04)]" />
            <h2 className="text-sm font-bold text-[var(--text-05)]">
              Embedding Model & Vector Quantization
            </h2>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
              <div className="text-[11px] text-[var(--text-03)]">Active Provider</div>
              <div className="mt-1 text-sm font-bold text-[var(--text-05)] uppercase">
                {telemetry?.embedding_provider || '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
              <div className="text-[11px] text-[var(--text-03)]">Embedding Model</div>
              <div className="mt-1 truncate text-sm font-bold text-[var(--text-05)]">
                {telemetry?.embedding_model || '—'}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/50 p-3">
              <div className="text-[11px] text-[var(--text-03)]">Vector Dimensions</div>
              <div className="mt-1 text-sm font-bold text-[var(--theme-primary-04)]">
                {telemetry?.embedding_dimensions ? `${telemetry.embedding_dimensions}d` : '—'}
              </div>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {QUANTIZATION_OPTIONS.map((opt) => {
              const selected = draft.vector_quantization === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateField('vector_quantization', opt.value)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? 'border-[var(--theme-primary-05)] bg-[var(--theme-primary-05)]/12'
                      : 'border-[var(--border-01)] bg-[var(--background-tint-01)]/40 hover:border-[var(--border-02)]'
                  }`}
                >
                  <div className="text-xs font-bold text-[var(--text-05)]">{opt.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[var(--text-03)]">
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Chunking & Indexing Pipeline */}
        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Layers className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-[var(--text-05)]">
              Chunking & Contextual Indexing
            </h2>
          </div>

          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Chunk Size (Characters)
              </label>
              <input
                type="number"
                min={200}
                max={4000}
                value={draft.chunk_size_chars}
                onChange={(e) => updateField('chunk_size_chars', Number(e.target.value))}
                className="cube-input text-xs"
              />
              <p className="mt-1 text-[11px] text-[var(--text-02)]">
                Recommended: 800 – 1200 chars per passage.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-04)]">
                Chunk Overlap (Characters)
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={draft.chunk_overlap_chars}
                onChange={(e) => updateField('chunk_overlap_chars', Number(e.target.value))}
                className="cube-input text-xs"
              />
              <p className="mt-1 text-[11px] text-[var(--text-02)]">
                Preserves context continuity across adjacent chunk boundaries.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <SettingSwitchRow
              title="Multipass Document Indexing"
              description="Generate summary-level and fine-grained chunk passes for long multi-section documents."
              checked={Boolean(draft.multipass_indexing)}
              onChange={(val) => updateField('multipass_indexing', val)}
            />
            <SettingSwitchRow
              title="Contextual RAG Retrieval Prefix"
              description="Prepend document title and section breadcrumbs before generating embeddings."
              checked={Boolean(draft.contextual_rag_enabled)}
              onChange={(val) => updateField('contextual_rag_enabled', val)}
            />
            <SettingSwitchRow
              title="Vision Image Captioning"
              description="Use a vision-capable model to index figures and diagrams embedded in PDFs and slides."
              checked={Boolean(draft.image_captioning_enabled)}
              onChange={(val) => updateField('image_captioning_enabled', val)}
            />
          </div>
        </section>

        {/* Hybrid Search Weighting & Embedding Rate Limit Card (Onyx EmbeddingRateLimitCard) */}
        <section className="rounded-2xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Sliders className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold text-[var(--text-05)]">
              Hybrid Retrieval & Rate Limiting
            </h2>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/40 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-05)]">
                  Vector vs Keyword Weight (Hybrid Alpha)
                </span>
                <span className="font-mono font-bold text-[var(--theme-primary-04)]">
                  {Number(draft.hybrid_alpha).toFixed(2)} Semantic
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={draft.hybrid_alpha}
                onChange={(e) => updateField('hybrid_alpha', Number(e.target.value))}
                className="mt-2 w-full accent-[var(--theme-primary-05)]"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[var(--text-02)]">
                <span>0.0 (Keyword FTS)</span>
                <span>0.5 (Balanced RRF)</span>
                <span>1.0 (Pure Semantic)</span>
              </div>
            </div>

            <SettingSwitchRow
              title="Enable Second-Stage Cross-Signal Reranker"
              description="Re-score retrieved candidate chunks by semantic density and query phrase overlap."
              checked={Boolean(draft.use_reranker_default)}
              onChange={(val) => updateField('use_reranker_default', val)}
            />

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)]/40 p-3.5">
              <div className="flex items-start gap-2.5">
                <Gauge className="mt-0.5 h-4 w-4 text-sky-400" />
                <div>
                  <div className="text-xs font-semibold text-[var(--text-05)]">
                    Embedding API Rate Limit (Requests / Minute)
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-03)]">
                    Throttle background embedding bursts (`0` = unlimited for local Ollama).
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={draft.embedding_rate_limit_rpm}
                  onChange={(e) => updateField('embedding_rate_limit_rpm', Number(e.target.value))}
                  aria-label="Embedding rate limit RPM"
                  className="cube-input w-28 text-xs"
                />
                {Number(draft.embedding_rate_limit_rpm) > 0 && (
                  <button
                    type="button"
                    onClick={() => updateField('embedding_rate_limit_rpm', 0)}
                    className="cube-btn-secondary text-xs"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--border-01)] pt-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-02)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--theme-primary-04)]" />
              <span>Chunking updates automatically apply on next ingest or re-index.</span>
            </span>
            <button
              type="submit"
              disabled={!isDirty || updateMutation.isPending}
              className="cube-btn-primary text-xs disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Index Settings</span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
