import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  FolderOpen,
  X,
} from 'lucide-react';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { DocumentsTable } from '@/features/documents/components/DocumentsTable';
import { DocumentUploadZone } from '@/features/documents/components/DocumentUploadZone';
import {
  useDeleteDocumentMutation,
  useDocumentsQuery,
  useUploadDocumentMutation,
} from '@/hooks/useDocumentQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';

export function DocumentsPage() {
  const [selectedUploadKbId, setSelectedUploadKbId] = useState('');
  const [kbFilter, setKbFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadNotice, setUploadNotice] = useState(null);

  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const documentsQuery = useDocumentsQuery({
    knowledgeBaseId: kbFilter || undefined,
  });
  const uploadMutation = useUploadDocumentMutation();
  const deleteMutation = useDeleteDocumentMutation();

  const knowledgeBases = useMemo(
    () => knowledgeBasesQuery.data?.data?.items || [],
    [knowledgeBasesQuery.data]
  );
  const documents = useMemo(() => documentsQuery.data?.data?.items || [], [documentsQuery.data]);

  useEffect(() => {
    if (!selectedUploadKbId && knowledgeBases.length > 0) {
      setSelectedUploadKbId(knowledgeBases[0].id);
    }
  }, [knowledgeBases, selectedUploadKbId]);

  const knowledgeBaseMap = useMemo(() => {
    const map = {};
    for (const kb of knowledgeBases) {
      map[kb.id] = kb.name;
    }
    return map;
  }, [knowledgeBases]);

  const stats = useMemo(() => {
    const total = documents.length;
    const indexed = documents.filter((doc) => doc.status === 'indexed').length;
    const inFlight = documents.filter(
      (doc) => doc.status === 'pending' || doc.status === 'processing'
    ).length;
    const failed = documents.filter((doc) => doc.status === 'failed').length;

    return [
      {
        key: 'all',
        label: 'Total Documents',
        count: total,
        icon: FileText,
        cardClass:
          'border-slate-200/85 bg-white/90 dark:border-sky-400/20 dark:bg-gradient-to-br dark:from-[#081533]/92 dark:to-[#0c1f4a]/88',
        iconWrapClass: 'bg-blue-500 text-white shadow-md shadow-blue-500/30',
        chevronClass:
          'bg-slate-100 text-slate-600 dark:bg-sky-500/15 dark:text-sky-300 dark:border dark:border-sky-400/30',
      },
      {
        key: 'indexed',
        label: 'Indexed',
        count: indexed,
        icon: CheckCircle2,
        cardClass:
          'border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/45 to-emerald-50/85 dark:border-emerald-400/22 dark:bg-gradient-to-br dark:from-[#081834]/92 dark:to-[#0c2747]/88',
        iconWrapClass: 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30',
        chevronClass:
          'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border dark:border-emerald-400/30',
      },
      {
        key: 'processing',
        label: 'Processing / Pending',
        count: inFlight,
        icon: Clock,
        cardClass:
          'border-amber-200/80 bg-gradient-to-br from-white via-amber-50/45 to-amber-50/85 dark:border-amber-400/22 dark:bg-gradient-to-br dark:from-[#121933]/92 dark:to-[#22213b]/88',
        iconWrapClass: 'bg-amber-400 text-slate-900 shadow-md shadow-amber-400/30',
        chevronClass:
          'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 dark:border dark:border-amber-400/30',
      },
      {
        key: 'failed',
        label: 'Failed',
        count: failed,
        icon: AlertCircle,
        cardClass:
          'border-rose-200/80 bg-gradient-to-br from-white via-rose-50/45 to-rose-50/85 dark:border-rose-400/22 dark:bg-gradient-to-br dark:from-[#1d1330]/92 dark:to-[#321536]/88',
        iconWrapClass: 'bg-rose-500 text-white shadow-md shadow-rose-500/30',
        chevronClass:
          'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 dark:border dark:border-rose-400/30',
      },
    ];
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesSearch = !query || (doc.title || '').toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'processing'
            ? doc.status === 'processing' || doc.status === 'pending'
            : doc.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [documents, searchTerm, statusFilter]);

  const handleFilesSelected = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !selectedUploadKbId) {
      return;
    }

    let uploadedCount = 0;
    const errors = [];

    for (const file of files) {
      try {
        await uploadMutation.mutateAsync({
          knowledgeBaseId: selectedUploadKbId,
          file,
        });
        uploadedCount += 1;
      } catch (error) {
        errors.push(`${file.name}: ${error.message || 'Upload failed'}`);
      }
    }

    if (errors.length === 0) {
      setUploadNotice({
        tone: 'success',
        text: `Queued ${uploadedCount} ${uploadedCount === 1 ? 'document' : 'documents'} for background parsing & indexing.`,
      });
    } else {
      setUploadNotice({
        tone: 'error',
        text: `Uploaded ${uploadedCount} file(s). Errors: ${errors.join('; ')}`,
      });
    }
  };

  const handleDeleteDocument = async (doc) => {
    try {
      await deleteMutation.mutateAsync(doc.id);
      setUploadNotice({
        tone: 'info',
        text: `Deleted "${doc.title}" from storage and vector index.`,
      });
    } catch (error) {
      setUploadNotice({
        tone: 'error',
        text: error.message || `Failed to delete "${doc.title}".`,
      });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <section className="theme-transition relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#eef5ff] via-[#e4eeff] to-[#dbe9ff] px-5 py-4 shadow-xs sm:px-6 sm:py-5 dark:border-sky-400/20 dark:bg-gradient-to-r dark:from-[#081533] dark:via-[#0b1d45] dark:to-[#112a63]">
        <div className="relative z-10 flex items-center gap-3.5 sm:gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/30">
            <FolderOpen className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
              Document Upload &amp; Management
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              Upload enterprise files to MinIO and monitor Celery + pgvector indexing live.
            </p>
          </div>
        </div>
      </section>

      <DocumentUploadZone
        knowledgeBases={knowledgeBases}
        selectedKbId={selectedUploadKbId}
        onSelectKb={setSelectedUploadKbId}
        isUploading={uploadMutation.isPending}
        onFilesSelected={handleFilesSelected}
      />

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
            aria-label="Dismiss notice"
            className="rounded-md p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === card.key && card.key !== 'all' ? 'all' : card.key
                )
              }
              className={`theme-transition group flex items-center justify-between rounded-2xl border p-4 text-left shadow-xs backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:shadow-md ${
                card.cardClass
              } ${
                isSelected && card.key !== 'all'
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

      {documentsQuery.isLoading ? (
        <LoadingState message="Loading workspace documents..." />
      ) : documentsQuery.isError ? (
        <ErrorState
          title="Unable to load documents"
          message={documentsQuery.error?.message}
          onRetry={() => documentsQuery.refetch()}
        />
      ) : (
        <DocumentsTable
          documents={filteredDocuments}
          knowledgeBaseMap={knowledgeBaseMap}
          knowledgeBases={knowledgeBases}
          kbFilter={kbFilter}
          onKbFilterChange={setKbFilter}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onResetFilters={() => {
            setSearchTerm('');
            setKbFilter('');
            setStatusFilter('all');
          }}
          onInspectDocument={(doc, ext) =>
            setUploadNotice({
              tone: 'info',
              text: `"${doc.title}" • Type: ${ext} • Status: ${doc.status} • Key: ${doc.storage_key}`,
            })
          }
          onDeleteDocument={handleDeleteDocument}
          deletingDocumentId={deleteMutation.isPending ? deleteMutation.variables : null}
        />
      )}
    </div>
  );
}
