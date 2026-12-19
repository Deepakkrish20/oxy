import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  X,
} from 'lucide-react';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { DocumentsTable } from '@/features/documents/components/DocumentsTable';
import { DocumentUploadZone } from '@/features/documents/components/DocumentUploadZone';
import {
  useDeleteDocumentMutation,
  useDocumentChunksQuery,
  useDocumentsQuery,
  useReindexDocumentMutation,
  useUploadBatchMutation,
  useUploadDocumentMutation,
} from '@/hooks/useDocumentQueries';
import { useKnowledgeBasesQuery } from '@/hooks/useKnowledgeBaseQueries';
import { documentsService } from '@/services/documentsService';

export function DocumentsPage() {
  const [selectedUploadKbId, setSelectedUploadKbId] = useState('');
  const [kbFilter, setKbFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadNotice, setUploadNotice] = useState(null);
  const [inspectingDoc, setInspectingDoc] = useState(null);

  const knowledgeBasesQuery = useKnowledgeBasesQuery();
  const documentsQuery = useDocumentsQuery({
    knowledgeBaseId: kbFilter || undefined,
  });
  const chunksQuery = useDocumentChunksQuery(inspectingDoc?.id);
  const uploadMutation = useUploadDocumentMutation();
  const uploadBatchMutation = useUploadBatchMutation();
  const reindexMutation = useReindexDocumentMutation();
  const deleteMutation = useDeleteDocumentMutation();

  const knowledgeBases = useMemo(
    () => knowledgeBasesQuery.data?.data?.items || [],
    [knowledgeBasesQuery.data]
  );
  const documents = useMemo(() => documentsQuery.data?.data?.items || [], [documentsQuery.data]);
  const inspectedChunks = chunksQuery.data?.data?.items || [];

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
        cardClass: 'cube-surface',
        iconWrapClass: 'bg-[var(--theme-primary-05)] text-white shadow-sm',
        chevronClass:
          'bg-[var(--background-tint-02)] text-[var(--text-04)] border border-[var(--border-01)]',
      },
      {
        key: 'indexed',
        label: 'Indexed',
        count: indexed,
        icon: CheckCircle2,
        cardClass: 'cube-surface',
        iconWrapClass: 'bg-emerald-600 text-white shadow-sm',
        chevronClass:
          'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/25',
      },
      {
        key: 'processing',
        label: 'Processing / Pending',
        count: inFlight,
        icon: Clock,
        cardClass: 'cube-surface',
        iconWrapClass: 'bg-amber-500 text-zinc-950 shadow-sm',
        chevronClass:
          'bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/25',
      },
      {
        key: 'failed',
        label: 'Failed',
        count: failed,
        icon: AlertCircle,
        cardClass: 'cube-surface',
        iconWrapClass: 'bg-rose-600 text-white shadow-sm',
        chevronClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/25',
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

    if (files.length === 1) {
      try {
        const res = await uploadMutation.mutateAsync({
          knowledgeBaseId: selectedUploadKbId,
          file: files[0],
          deduplicate: true,
        });
        const uploaded = res?.data;
        setUploadNotice({
          tone: uploaded?.deduplicated ? 'info' : 'success',
          text: uploaded?.deduplicated
            ? `Identical file "${files[0].name}" already exists in this Knowledge Base.`
            : `Queued "${files[0].name}" for background parsing & indexing.`,
        });
      } catch (error) {
        setUploadNotice({
          tone: 'error',
          text: `${files[0].name}: ${error.message || 'Upload failed'}`,
        });
      }
      return;
    }

    try {
      const batchResp = await uploadBatchMutation.mutateAsync({
        knowledgeBaseId: selectedUploadKbId,
        files,
        deduplicate: true,
      });
      const summary = batchResp?.data;
      setUploadNotice({
        tone: summary?.failed ? 'error' : 'success',
        text: `Batch upload complete: ${summary?.succeeded ?? 0} succeeded, ${summary?.failed ?? 0} failed.`,
      });
    } catch (error) {
      setUploadNotice({
        tone: 'error',
        text: error.message || 'Batch upload failed.',
      });
    }
  };

  const handleReindexDocument = async (doc) => {
    try {
      await reindexMutation.mutateAsync(doc.id);
      setUploadNotice({
        tone: 'info',
        text: `Re-indexing "${doc.title}". Existing chunks cleared and Celery job queued.`,
      });
    } catch (error) {
      setUploadNotice({
        tone: 'error',
        text: error.message || `Failed to re-index "${doc.title}".`,
      });
    }
  };

  const handleDownloadDocument = async (doc) => {
    try {
      const blob = await documentsService.downloadDocumentBlob(doc.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.title || 'document';
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setUploadNotice({
        tone: 'error',
        text: error.message || `Failed to download "${doc.title}".`,
      });
    }
  };

  const handleDeleteDocument = async (doc) => {
    try {
      await deleteMutation.mutateAsync(doc.id);
      if (inspectingDoc?.id === doc.id) {
        setInspectingDoc(null);
      }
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
      {/* CUBE Editorial Section Header */}
      <section className="theme-transition onyx-surface bg-dot-grid relative overflow-hidden px-5 py-5 sm:px-6">
        <div className="relative z-10 flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary-05)] text-white shadow-sm">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--text-05)] sm:text-xl">
              Document Upload &amp; Ingestion Hub
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-03)] sm:text-sm">
              Upload enterprise files to MinIO object storage and monitor live pgvector indexing.
            </p>
          </div>
        </div>
      </section>

      <DocumentUploadZone
        knowledgeBases={knowledgeBases}
        selectedKbId={selectedUploadKbId}
        onSelectKb={setSelectedUploadKbId}
        isUploading={uploadMutation.isPending || uploadBatchMutation.isPending}
        onFilesSelected={handleFilesSelected}
      />

      {uploadNotice && (
        <div
          role="status"
          className={`theme-transition flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
            uploadNotice.tone === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
              : uploadNotice.tone === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--border-01)] bg-[var(--theme-primary-00)] text-[var(--theme-primary-05)]'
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
              className={`theme-transition group flex items-center justify-between p-4 text-left transition-all hover:-translate-y-0.5 ${
                card.cardClass
              } ${isSelected && card.key !== 'all' ? 'ring-2 ring-[var(--theme-primary-05)]' : ''}`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconWrapClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none text-zinc-900 dark:text-white">
                    {card.count}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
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
              text: `"${doc.title}" • Type: ${ext} • Status: ${doc.status} • SHA256: ${doc.content_sha256 || 'n/a'}`,
            })
          }
          onInspectChunks={(doc) => setInspectingDoc(doc)}
          onReindexDocument={handleReindexDocument}
          onDownloadDocument={handleDownloadDocument}
          onDeleteDocument={handleDeleteDocument}
          reindexingDocumentId={reindexMutation.isPending ? reindexMutation.variables : null}
          deletingDocumentId={deleteMutation.isPending ? deleteMutation.variables : null}
        />
      )}

      {inspectingDoc && (
        <section className="theme-transition onyx-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4.5 w-4.5 text-teal-600 dark:text-teal-400" />
              <div>
                <h4 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Extracted Chunks: {inspectingDoc.title}
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Showing up to 50 indexed vector chunks stored for this document.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInspectingDoc(null)}
              aria-label="Close chunk inspector"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {chunksQuery.isLoading ? (
            <div className="flex items-center gap-2 py-6 text-xs text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
              <span>Loading document chunks...</span>
            </div>
          ) : inspectedChunks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-200 py-6 text-center text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
              No indexed chunks found yet for this document.
            </p>
          ) : (
            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {inspectedChunks.map((chunk) => (
                <div key={chunk.id} className="onyx-subsurface p-3 text-xs">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-teal-300">
                    <span>Chunk #{chunk.chunk_index}</span>
                    {chunk.embedding_model && (
                      <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                        {chunk.embedding_model}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {chunk.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
