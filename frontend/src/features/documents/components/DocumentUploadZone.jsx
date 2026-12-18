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
    <section className="theme-transition space-y-3 rounded-3xl border border-slate-200/85 bg-white/90 p-4 shadow-sm backdrop-blur-xl sm:p-6 dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
      {/* Target Knowledge Base Selector */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label
            htmlFor="upload-kb-select"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Target Knowledge Base
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Uploaded files are stored in MinIO and indexed into pgvector automatically.
          </p>
        </div>

        {hasKnowledgeBases ? (
          <select
            id="upload-kb-select"
            value={selectedKbId}
            onChange={(event) => onSelectKb(event.target.value)}
            className="theme-transition rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none sm:min-w-[240px] dark:border-sky-400/25 dark:bg-[#0d1d42] dark:text-slate-100"
          >
            {knowledgeBases.map((kb) => (
              <option key={kb.id} value={kb.id}>
                {kb.name} ({kb.document_count ?? 0} docs)
              </option>
            ))}
          </select>
        ) : (
          <Link
            to={ROUTES.KNOWLEDGE_BASE}
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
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
            ? 'cursor-not-allowed border-slate-200 bg-slate-50/70 opacity-65 dark:border-sky-400/15 dark:bg-[#071128]/60'
            : isDragging
              ? 'cursor-pointer border-blue-500 bg-blue-50/90 dark:border-sky-400 dark:bg-[#102657]/90'
              : 'cursor-pointer border-blue-300/80 bg-gradient-to-br from-[#f8fbff]/92 via-[#eff5ff]/88 to-[#e3eeff]/88 hover:border-blue-400 dark:border-sky-400/35 dark:bg-gradient-to-br dark:from-[#081533]/88 dark:via-[#0b1d45]/88 dark:to-[#0f2659]/85 dark:hover:border-sky-400/60'
        }`}
      >
        <div className="relative z-10 flex flex-col items-center">
          <div className="relative mb-3 flex h-20 w-44 items-center justify-center">
            <div className="absolute left-3 top-2 -rotate-12 rounded-md border border-blue-200/70 bg-white/75 p-1.5 text-blue-400/75 shadow-xs dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300/60">
              <FileText className="h-4 w-4" />
            </div>
            <div className="absolute right-3 top-2 rotate-12 rounded-md border border-blue-200/70 bg-white/75 p-1.5 text-blue-400/75 shadow-xs dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300/60">
              <FileText className="h-4 w-4" />
            </div>
            <div className="relative flex h-14 w-16 items-center justify-center rounded-2xl bg-gradient-to-b from-sky-400 via-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/35">
              {isUploading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <Upload className="h-6 w-6 stroke-[2.4]" />
              )}
            </div>
          </div>

          <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
            {isUploading
              ? 'Uploading document to workspace...'
              : hasKnowledgeBases
                ? 'Drag and drop your documents here'
                : 'Select or create a Knowledge Base to upload'}
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-600 sm:text-sm dark:text-slate-300">
            or click to browse files
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
            Supports PDF, DOCX, PPTX, CSV, XLSX, TXT, MD
          </p>
        </div>
      </div>
    </section>
  );
}
