import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudUpload,
  FileText,
  FolderOpen,
  History,
  ListFilter,
  MoreVertical,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { apiClient } from '@/services/apiClient';

const INITIAL_DOCUMENTS = [
  {
    id: 'doc-enterprise-guide',
    fileName: 'Enterprise_Guide.pdf',
    type: 'PDF',
    size: '2.4 MB',
    status: 'Processed',
    uploadedOn: 'Jun 18, 2026 • 14:30',
    iconTone: 'red',
  },
  {
    id: 'doc-project-requirements',
    fileName: 'Project_Requirements.docx',
    type: 'DOCX',
    size: '1.8 MB',
    status: 'Processing',
    uploadedOn: 'Jun 18, 2026 • 13:45',
    iconTone: 'blue',
  },
  {
    id: 'doc-notes',
    fileName: 'Notes.txt',
    type: 'TXT',
    size: '12 KB',
    status: 'Processed',
    uploadedOn: 'Jun 18, 2026 • 12:20',
    iconTone: 'emerald',
  },
  {
    id: 'doc-architecture-diagram',
    fileName: 'Architecture_Diagram.pdf',
    type: 'PDF',
    size: '3.1 MB',
    status: 'Failed',
    uploadedOn: 'Jun 17, 2026 • 16:10',
    iconTone: 'sky',
  },
];

const STATS_CARDS = [
  {
    key: 'All',
    count: 24,
    label: 'Total Documents',
    icon: FileText,
    cardClass:
      'border-blue-200/75 bg-gradient-to-br from-white/95 to-blue-50/70 dark:border-blue-400/25 dark:from-[#0b1b3e]/90 dark:to-[#0f2454]/85',
    iconWrapClass:
      'bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-md shadow-blue-500/25 ring-4 ring-blue-500/12 dark:ring-blue-400/15',
    chevronClass: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
  },
  {
    key: 'Processed',
    count: 20,
    label: 'Successfully Processed',
    icon: CheckCircle2,
    cardClass:
      'border-emerald-200/75 bg-gradient-to-br from-white/95 to-emerald-50/65 dark:border-emerald-400/25 dark:from-[#071c2b]/90 dark:to-[#0a2b34]/85',
    iconWrapClass:
      'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25 ring-4 ring-emerald-500/12 dark:ring-emerald-400/15',
    chevronClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  {
    key: 'Processing',
    count: 3,
    label: 'Processing / Pending',
    icon: Clock,
    cardClass:
      'border-amber-200/75 bg-gradient-to-br from-white/95 to-amber-50/65 dark:border-amber-400/25 dark:from-[#1f1921]/90 dark:to-[#29201c]/85',
    iconWrapClass:
      'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25 ring-4 ring-amber-500/12 dark:ring-amber-400/15',
    chevronClass: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  },
  {
    key: 'Failed',
    count: 1,
    label: 'Failed Documents',
    icon: AlertTriangle,
    cardClass:
      'border-rose-200/80 bg-gradient-to-br from-white/95 to-rose-50/85 dark:border-rose-400/30 dark:from-[#261224]/90 dark:to-[#361529]/85',
    iconWrapClass:
      'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/25 ring-4 ring-rose-500/12 dark:ring-rose-400/15',
    chevronClass: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  },
];

function getTypePillClass(type) {
  switch (type) {
    case 'PDF':
      return 'border-rose-200/80 bg-rose-50/90 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';
    case 'DOCX':
      return 'border-blue-200/80 bg-blue-50/90 text-blue-600 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300';
    case 'TXT':
      return 'border-emerald-200/80 bg-emerald-50/90 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300';
    default:
      return 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300';
  }
}

function getFileBadge(tone, type) {
  const palette =
    tone === 'red'
      ? 'bg-gradient-to-br from-rose-500 to-red-600'
      : tone === 'blue'
        ? 'bg-gradient-to-br from-blue-500 to-indigo-600'
        : tone === 'emerald'
          ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
          : 'bg-gradient-to-br from-sky-500 to-blue-600';

  const shortLabel = type === 'DOCX' ? 'DOC' : type;

  return (
    <span
      className={`inline-flex h-7 w-6 shrink-0 flex-col items-center justify-center rounded-md text-[8px] font-extrabold tracking-tight text-white shadow-xs ${palette}`}
    >
      {shortLabel}
    </span>
  );
}

function getStatusPill(status) {
  if (status === 'Processed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/95 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Processed
      </span>
    );
  }
  if (status === 'Processing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50/95 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
        <Clock className="h-3.5 w-3.5" />
        Processing
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50/95 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
      <AlertCircle className="h-3.5 w-3.5" />
      Failed
    </span>
  );
}

export function DocumentsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadNotice, setUploadNotice] = useState(null);
  const [activeActionRow, setActiveActionRow] = useState(null);
  const fileInputRef = useRef(null);

  const filteredDocuments = useMemo(() => {
    return INITIAL_DOCUMENTS.filter((doc) => {
      const matchesStatus = statusFilter === 'All' || doc.status === statusFilter;
      const matchesSearch =
        !searchTerm.trim() ||
        doc.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doc.type.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [searchTerm, statusFilter]);

  const handleFilesSelected = async (fileList) => {
    const file = fileList?.[0];
    if (!file) return;

    setUploadNotice({
      tone: 'info',
      text: `Selected "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB). Contacting /api/v1/documents/upload...`,
    });

    try {
      await apiClient.post('/documents/upload', {
        filename: file.name,
        content_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
      });
      setUploadNotice({
        tone: 'success',
        text: `Upload registered for "${file.name}".`,
      });
    } catch (err) {
      setUploadNotice({
        tone: 'error',
        text:
          err?.message ||
          'Document upload endpoint is not yet reachable or implemented on the backend.',
      });
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    handleFilesSelected(event.dataTransfer?.files);
  };

  return (
    <div className="space-y-5">
      {/* Top Page Title & Primary Action */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-md shadow-blue-500/30">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Document Management
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              Enterprise document upload, MinIO storage tracking, and async Celery ingestion status.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="theme-transition inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-500/30 hover:from-blue-600 hover:to-indigo-700 sm:self-auto sm:text-sm"
        >
          <CloudUpload className="h-4 w-4" />
          <span>Upload Documents</span>
          <ChevronRight className="h-4 w-4 opacity-85" />
        </button>
      </section>

      {/* Drag and Drop Upload Dropzone */}
      <section>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.txt,.md,.csv"
          onChange={(event) => handleFilesSelected(event.target.files)}
          className="hidden"
          aria-hidden="true"
        />
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`theme-transition relative cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all sm:py-10 ${
            isDragging
              ? 'border-blue-500 bg-blue-50/90 dark:border-sky-400 dark:bg-[#102657]/90'
              : 'border-blue-300/80 bg-gradient-to-br from-[#f8fbff]/92 via-[#eff5ff]/88 to-[#e3eeff]/88 hover:border-blue-400 dark:border-sky-400/35 dark:bg-gradient-to-br dark:from-[#081533]/88 dark:via-[#0b1d45]/88 dark:to-[#0f2659]/85 dark:hover:border-sky-400/60'
          }`}
        >
          {/* Subtle decorative wave inside dropzone */}
          <svg
            viewBox="0 0 900 180"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-55 transition-opacity duration-300 dark:opacity-0"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,140 C260,85 520,175 900,90 L900,180 L0,180 Z"
              fill="#dbeafe"
              fillOpacity="0.45"
            />
          </svg>
          <svg
            viewBox="0 0 900 180"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300 dark:opacity-80"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0,140 C260,85 520,175 900,90 L900,180 L0,180 Z"
              fill="#1d4ed8"
              fillOpacity="0.16"
            />
          </svg>

          <div className="relative z-10 flex flex-col items-center">
            {/* Cloud Upload Graphic with floating translucent document cards */}
            <div className="relative mb-3 flex h-20 w-44 items-center justify-center">
              <div className="absolute left-3 top-2 -rotate-12 rounded-md border border-blue-200/70 bg-white/75 p-1.5 text-blue-400/75 shadow-xs dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300/60">
                <FileText className="h-4 w-4" />
              </div>
              <div className="absolute left-8 bottom-2 rotate-6 rounded-md border border-blue-200/60 bg-white/70 p-1 text-blue-400/65 dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300/50">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <div className="absolute right-3 top-2 rotate-12 rounded-md border border-blue-200/70 bg-white/75 p-1.5 text-blue-400/75 shadow-xs dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300/60">
                <FileText className="h-4 w-4" />
              </div>
              <div className="absolute right-8 bottom-2 -rotate-6 rounded-md border border-blue-200/60 bg-white/70 p-1 text-blue-400/65 dark:border-sky-400/20 dark:bg-sky-500/10 dark:text-sky-300/50">
                <FileText className="h-3.5 w-3.5" />
              </div>

              <div className="relative flex h-16 w-22 items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-blue-400/25 blur-xl dark:bg-blue-500/35" />
                <div className="relative flex h-14 w-16 items-center justify-center rounded-2xl bg-gradient-to-b from-sky-400 via-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/35">
                  <Upload className="h-6 w-6 stroke-[2.4]" />
                </div>
              </div>
            </div>

            <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              Drag and drop your documents here
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-600 sm:text-sm dark:text-slate-300">
              or click to browse files
            </p>
            <p className="mt-1.5 text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
              Supports PDF, DOC, DOCX, TXT, and more • Max file size: 50MB
            </p>
          </div>
        </div>
      </section>

      {/* Real Upload Notice (when user picks or drops a file) */}
      {uploadNotice && (
        <div
          role="status"
          className={`theme-transition flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
            uploadNotice.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-[#381227]/85 dark:text-rose-200'
              : uploadNotice.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/60 dark:text-emerald-200'
                : 'border-blue-200 bg-blue-50 text-blue-800 dark:border-sky-400/30 dark:bg-[#0d1f47] dark:text-sky-200'
          }`}
        >
          <span>{uploadNotice.text}</span>
          <button
            type="button"
            onClick={() => setUploadNotice(null)}
            aria-label="Dismiss upload message"
            className="rounded-md p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4 Statistics Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STATS_CARDS.map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === card.key && card.key !== 'All' ? 'All' : card.key
                )
              }
              className={`theme-transition group flex items-center justify-between rounded-2xl border p-4 text-left shadow-xs backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-md ${
                card.cardClass
              } ${
                isSelected && card.key !== 'All'
                  ? 'ring-2 ring-blue-500/35 dark:ring-sky-400/45'
                  : ''
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${card.iconWrapClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none text-slate-900 dark:text-white">
                    {card.count}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {card.label}
                  </p>
                </div>
              </div>

              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5 ${card.chevronClass}`}
              >
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          );
        })}
      </section>

      {/* Recent Documents Table Card */}
      <section className="theme-transition rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-sm backdrop-blur-xl sm:p-5 dark:border-sky-400/18 dark:bg-[#081533]/88 dark:shadow-xl dark:shadow-black/35">
        {/* Table Toolbar */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-slate-700 dark:text-slate-200" />
            <h3 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              Recent Documents
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search input */}
            <div className="theme-transition flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/85 px-3 py-1.5 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-sky-400/20 dark:bg-[#0d1d42]/85">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search documents..."
                aria-label="Search documents"
                className="w-40 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none sm:w-44 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            {/* Status filter dropdown */}
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter documents by status"
                className="theme-transition appearance-none rounded-xl border border-slate-200/90 bg-slate-50/85 py-1.5 pl-3 pr-8 text-xs font-medium text-slate-700 focus:border-blue-400 focus:outline-none dark:border-sky-400/20 dark:bg-[#0d1d42]/85 dark:text-slate-200"
              >
                <option value="All">All Status</option>
                <option value="Processed">Processed</option>
                <option value="Processing">Processing</option>
                <option value="Failed">Failed</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            </div>

            {/* Reset/Filter icon button */}
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('All');
              }}
              title="Reset filters"
              aria-label="Reset filters"
              className="theme-transition flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50/85 text-slate-600 hover:bg-slate-100 dark:border-sky-400/20 dark:bg-[#0d1d42]/85 dark:text-slate-300 dark:hover:bg-[#13295c]"
            >
              <ListFilter className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Documents Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs font-semibold text-slate-500 dark:border-sky-400/15 dark:text-slate-400">
                <th className="py-3 pl-2 pr-4">File Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Uploaded On</th>
                <th className="py-3 pl-4 pr-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm dark:divide-sky-400/10">
              {filteredDocuments.length > 0 ? (
                filteredDocuments.map((doc) => (
                  <tr
                    key={doc.id}
                    className="theme-transition hover:bg-slate-50/85 dark:hover:bg-white/4"
                  >
                    <td className="py-3.5 pl-2 pr-4">
                      <div className="flex items-center gap-3">
                        {getFileBadge(doc.iconTone, doc.type)}
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {doc.fileName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getTypePillClass(
                          doc.type
                        )}`}
                      >
                        {doc.type}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {doc.size}
                    </td>
                    <td className="px-4 py-3.5">{getStatusPill(doc.status)}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                      {doc.uploadedOn}
                    </td>
                    <td className="relative py-3.5 pl-4 pr-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveActionRow((prev) => (prev === doc.id ? null : doc.id))
                        }
                        aria-label={`Actions for ${doc.fileName}`}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {activeActionRow === doc.id && (
                        <div className="theme-transition absolute right-4 top-11 z-20 w-40 rounded-xl border border-slate-200 bg-white p-1.5 text-left shadow-lg dark:border-sky-400/25 dark:bg-[#0d1d42]">
                          <button
                            type="button"
                            onClick={() => {
                              setUploadNotice({
                                tone: 'info',
                                text: `Inspecting metadata for "${doc.fileName}" (${doc.type}, ${doc.size}, status: ${doc.status}).`,
                              });
                              setActiveActionRow(null);
                            }}
                            className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            View details
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No documents match your current search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
