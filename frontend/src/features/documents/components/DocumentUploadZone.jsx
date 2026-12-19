import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Loader2, Upload } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export function DocumentUploadZone({
  knowledgeBases,
  selectedKbId,
  onSelectKb,
  isUploading,
  onFilesSelected,
}) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const hasKnowledgeBases = knowledgeBases.length > 0;
  const uploadDisabled = !selectedKbId || isUploading;

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (uploadDisabled) return;
    onFilesSelected(event.dataTransfer.files);
  };

  return (
    <section className="theme-transition onyx-surface space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label
            htmlFor="upload-kb-select"
            className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
          >
            Target Knowledge Base
          </label>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Files are uploaded to MinIO object storage and embedded into pgvector asynchronously.
          </p>
        </div>

        {hasKnowledgeBases ? (
          <select
            id="upload-kb-select"
            value={selectedKbId}
            onChange={(event) => onSelectKb(event.target.value)}
            className="theme-transition rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 focus:border-teal-500 focus:outline-none sm:min-w-[240px] dark:border-white/10 dark:bg-[#161a22] dark:text-zinc-100"
          >
            {knowledgeBases.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name} ({kb.document_count ?? 0} docs)
              </option>
            ))}
          </select>
        ) : (
          <Link to={ROUTES.KNOWLEDGE_BASE} className="onyx-btn-primary">
            Create a Knowledge Base First
          </Link>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        disabled={uploadDisabled}
        accept=".pdf,.doc,.docx,.pptx,.csv,.xlsx,.xls,.txt,.md"
        onChange={(event) => {
          onFilesSelected(event.target.files);
          event.target.value = '';
        }}
        className="hidden"
        aria-hidden="true"
      />

      <div
        role="button"
        tabIndex={uploadDisabled ? -1 : 0}
        onClick={() => !uploadDisabled && fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if (!uploadDisabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!uploadDisabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`theme-transition relative overflow-hidden rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all sm:py-10 ${
          uploadDisabled
            ? 'cursor-not-allowed border-[var(--border-01)] bg-[var(--background-tint-01)] opacity-60'
            : isDragging
              ? 'cursor-pointer border-[var(--theme-primary-05)] bg-[var(--theme-primary-00)]'
              : 'cursor-pointer border-[var(--border-02)] bg-[var(--background-tint-01)] hover:border-[var(--theme-primary-05)] hover:bg-[var(--theme-primary-00)]'
        }`}
      >
        <div className="relative z-10 flex flex-col items-center">
          <div className="relative mb-3 flex h-18 w-40 items-center justify-center">
            <div className="absolute left-2 top-2 -rotate-12 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-1.5 text-[var(--theme-primary-05)] shadow-xs">
              <FileText className="h-4 w-4" />
            </div>
            <div className="absolute right-2 top-2 rotate-12 rounded-lg border border-[var(--border-01)] bg-[var(--background-neutral-00)] p-1.5 text-[var(--theme-primary-05)] shadow-xs">
              <FileText className="h-4 w-4" />
            </div>
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--theme-primary-05)] text-white shadow-sm">
              {isUploading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <Upload className="h-6 w-6 stroke-[2.2]" />
              )}
            </div>
          </div>

          <p className="text-base font-bold text-zinc-900 dark:text-white">
            {isUploading
              ? 'Uploading document to workspace...'
              : hasKnowledgeBases
                ? 'Drag & drop files to ingest'
                : 'Select or create a Knowledge Base first'}
          </p>
          <p className="mt-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            or click to browse files
          </p>
          <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            Supports PDF, DOCX, PPTX, CSV, XLSX, TXT, MD
          </p>
        </div>
      </div>
    </section>
  );
}
