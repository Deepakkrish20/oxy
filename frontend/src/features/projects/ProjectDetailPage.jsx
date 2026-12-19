import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowUp,
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useDocumentsQuery } from '@/hooks/useDocumentQueries';
import {
  useAttachExistingDocumentMutation,
  useDeleteProjectMutation,
  useDetachProjectFileMutation,
  useProjectDetailQuery,
  useUpdateProjectMutation,
  useUploadProjectFileMutation,
} from '@/hooks/useProjectQueries';

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const detailQuery = useProjectDetailQuery(projectId);
  const docsQuery = useDocumentsQuery();
  const updateProjectMutation = useUpdateProjectMutation();
  const deleteProjectMutation = useDeleteProjectMutation();
  const uploadFileMutation = useUploadProjectFileMutation();
  const attachDocMutation = useAttachExistingDocumentMutation();
  const detachFileMutation = useDetachProjectFileMutation();

  const project = detailQuery.data?.data?.project;
  const files = detailQuery.data?.data?.files || [];
  const allDocs = docsQuery.data?.data?.items || [];

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [instructionsDraft, setInstructionsDraft] = useState('');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [selectedExistingDocId, setSelectedExistingDocId] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (project) {
      setTitleDraft(project.name || '');
      setInstructionsDraft(project.instructions || '');
    }
  }, [project]);

  if (detailQuery.isLoading) {
    return (
      <div className="cube-surface flex h-64 items-center justify-center text-xs text-[var(--text-03)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--theme-primary-05)]" />
        Loading project workspace...
      </div>
    );
  }

  if (detailQuery.isError || !project) {
    return (
      <div className="cube-surface p-8 text-center text-sm text-rose-500">
        Project not found or you do not have access to view it.
      </div>
    );
  }

  const handleSaveRename = async () => {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === project.name) {
      setTitleDraft(project.name);
      return;
    }
    await updateProjectMutation.mutateAsync({ projectId, payload: { name: trimmed } });
  };

  const handleSaveInstructions = async (event) => {
    event.preventDefault();
    setSavedNotice('');
    await updateProjectMutation.mutateAsync({
      projectId,
      payload: { instructions: instructionsDraft },
    });
    setSavedNotice('Project instructions saved.');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleStartProjectChat = (event) => {
    event.preventDefault();
    const qs = new URLSearchParams({ projectId });
    if (quickPrompt.trim()) qs.set('prompt', quickPrompt.trim());
    navigate(`${ROUTES.CHAT}?${qs.toString()}`);
  };

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await uploadFileMutation.mutateAsync({ projectId, file });
  };

  const handleAttachExisting = async () => {
    if (!selectedExistingDocId) return;
    await attachDocMutation.mutateAsync({ projectId, documentId: selectedExistingDocId });
    setSelectedExistingDocId('');
  };

  const handleDeleteProject = async () => {
    await deleteProjectMutation.mutateAsync(projectId);
    navigate(ROUTES.CHAT);
  };

  const attachedIds = new Set(files.map((f) => f.document_id));
  const attachableDocs = allDocs.filter((d) => !attachedIds.has(d.id));

  return (
    <div className="space-y-6 pb-8">
      {/* Project Header + Quick Prompt Bar */}
      <section className="cube-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] text-[var(--theme-primary-05)]">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              {editingTitle ? (
                <input
                  type="text"
                  autoFocus
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={handleSaveRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveRename();
                    if (e.key === 'Escape') {
                      setTitleDraft(project.name);
                      setEditingTitle(false);
                    }
                  }}
                  className="cube-input py-1 text-lg font-bold"
                />
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-[var(--text-05)]">
                    {project.name}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setEditingTitle(true)}
                    aria-label="Rename project"
                    className="rounded p-1 text-[var(--text-02)] hover:text-[var(--text-05)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <p className="mt-0.5 text-xs text-[var(--text-03)]">
                {project.conversation_count} chat(s) &bull; {files.length} attached file(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDeleteProject}
            disabled={deleteProjectMutation.isPending}
            className="cube-btn-secondary text-rose-500 hover:border-rose-500/50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Project</span>
          </button>
        </div>

        {/* Inline Starter Input for Project Chat */}
        <form
          onSubmit={handleStartProjectChat}
          className="mt-5 flex items-center gap-2 rounded-2xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-2 focus-within:border-[var(--theme-primary-05)]"
        >
          <input
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder={`Ask anything inside "${project.name}"...`}
            className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-sm text-[var(--text-05)] placeholder:text-[var(--text-02)] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Start project chat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--theme-primary-05)] text-white hover:bg-[var(--theme-primary-04)]"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Project Instructions */}
        <section className="cube-surface p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-05)]">Project Instructions</h2>
              <p className="text-xs text-[var(--text-03)]">
                Automatically injected into every AI chat started inside this project.
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
          </div>

          <form onSubmit={handleSaveInstructions} className="space-y-3">
            <textarea
              rows={6}
              value={instructionsDraft}
              onChange={(e) => setInstructionsDraft(e.target.value)}
              placeholder="Example: Always respond concisely with citations, prioritize Q4 policy metrics, and format timelines as tables."
              className="cube-input resize-y text-xs leading-relaxed"
            />
            <button
              type="submit"
              disabled={updateProjectMutation.isPending}
              className="cube-btn-primary text-xs"
            >
              {updateProjectMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Instructions</span>
            </button>
          </form>
        </section>

        {/* Project Files */}
        <section className="cube-surface p-5 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-05)]">Project Files</h2>
              <p className="text-xs text-[var(--text-03)]">
                Upload or attach reference files included in this project&apos;s AI context.
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.csv,.xlsx,.xls,.txt,.md"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadFileMutation.isPending}
                onClick={() => fileInputRef.current?.click()}
                className="cube-btn-primary text-xs"
              >
                {uploadFileMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>Upload File</span>
              </button>
            </div>
          </div>

          {attachableDocs.length > 0 && (
            <div className="mb-3 flex items-center gap-2">
              <select
                value={selectedExistingDocId}
                onChange={(e) => setSelectedExistingDocId(e.target.value)}
                aria-label="Attach existing document"
                className="cube-input flex-1 py-1.5 text-xs"
              >
                <option value="">Attach an existing workspace document...</option>
                {attachableDocs.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedExistingDocId || attachDocMutation.isPending}
                onClick={handleAttachExisting}
                className="cube-btn-secondary shrink-0 px-3 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Attach</span>
              </button>
            </div>
          )}

          {files.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-01)] py-8 text-center text-xs text-[var(--text-02)]">
              No files attached to this project yet.
            </div>
          ) : (
            <div className="space-y-2">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--theme-primary-05)]" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text-05)]">{file.title}</p>
                      <p className="text-[11px] text-[var(--text-03)]">
                        {file.status} &bull; {file.chunk_count} chunk(s)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      detachFileMutation.mutate({ projectId, documentId: file.document_id })
                    }
                    aria-label={`Remove ${file.title}`}
                    className="rounded p-1 text-[var(--text-02)] hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Project Conversations */}
      <section className="cube-surface p-5">
        <h2 className="mb-3 text-sm font-semibold text-[var(--text-05)]">
          Conversations in this Project ({project.conversations?.length || 0})
        </h2>

        {!project.conversations?.length ? (
          <p className="text-xs text-[var(--text-02)]">
            Ask a question above or drag any conversation from Recents into &ldquo;{project.name}
            &rdquo; in the left sidebar.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {project.conversations.map((conv) => (
              <Link
                key={conv.id}
                to={`${ROUTES.CHAT}?conversation=${encodeURIComponent(conv.id)}&projectId=${encodeURIComponent(project.id)}`}
                className="flex items-center gap-2.5 rounded-xl border border-[var(--border-01)] bg-[var(--background-tint-01)] p-3 text-xs transition hover:border-[var(--border-02)]"
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-[var(--theme-primary-05)]" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text-05)]">
                    {conv.title || 'Untitled conversation'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-02)]">
                    {new Date(conv.updated_at).toLocaleDateString()}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
