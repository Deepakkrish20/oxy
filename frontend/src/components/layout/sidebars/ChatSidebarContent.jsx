import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  FileText,
  Folder,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  Loader2,
  MessageSquare,
  Search,
  SlidersHorizontal,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useConversationsQuery, useDeleteConversationMutation } from '@/hooks/useChatQueries';
import {
  useCreateProjectMutation,
  useMoveConversationToProjectMutation,
  useProjectsQuery,
  useRemoveConversationFromProjectMutation,
} from '@/hooks/useProjectQueries';
import { useAppStore } from '@/store/useAppStore';
import {
  BrandedSidebarHeader,
  SidebarFooter,
  SidebarSection,
  SidebarTab,
} from '@/components/layout/sidebars/SidebarPrimitives';

export function ChatSidebarContent({ folded = false, onToggleFold, onNavigate }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { setCommandMenuOpen, triggerNewChatSession } = useAppStore();

  const conversationsQuery = useConversationsQuery({ includeArchived: false });
  const deleteConversationMutation = useDeleteConversationMutation();
  const projectsQuery = useProjectsQuery();
  const createProjectMutation = useCreateProjectMutation();
  const moveChatMutation = useMoveConversationToProjectMutation();
  const removeChatMutation = useRemoveConversationFromProjectMutation();

  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectError, setProjectError] = useState('');
  const [expandedProjects, setExpandedProjects] = useState({});
  const [draggedChat, setDraggedChat] = useState(null);
  const [dropTargetKey, setDropTargetKey] = useState(null);
  const [confirmDeleteConv, setConfirmDeleteConv] = useState(null);

  useEffect(() => {
    if (!confirmDeleteConv) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !deleteConversationMutation.isPending) {
        setConfirmDeleteConv(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [confirmDeleteConv, deleteConversationMutation.isPending]);

  const handleConfirmDeleteConversation = async () => {
    if (!confirmDeleteConv || deleteConversationMutation.isPending) return;
    const targetId = confirmDeleteConv.id;
    try {
      await deleteConversationMutation.mutateAsync(targetId);
      setConfirmDeleteConv(null);
      if (activeConversationParam === targetId) {
        navigate(ROUTES.CHAT);
        triggerNewChatSession();
      }
    } catch {
      // Keep dialog open or allow user to retry/cancel cleanly.
    }
  };

  const projects = projectsQuery.data?.data || [];
  const allConversations = conversationsQuery.data?.data?.items || [];
  const recentUnassigned = allConversations.filter((c) => !c.project_id);

  const searchParams = new URLSearchParams(location.search);
  const activeConversationParam = searchParams.get('conversation');
  const activeProjectParam = searchParams.get('projectId');
  const isNewChatSelected =
    location.pathname === ROUTES.CHAT && !activeConversationParam && !activeProjectParam;

  const handleNewSession = () => {
    navigate(ROUTES.CHAT);
    triggerNewChatSession();
    onNavigate?.();
  };

  const handleOpenConversation = (conversationId, projectId = null) => {
    onNavigate?.();
    const qs = new URLSearchParams({ conversation: conversationId });
    if (projectId) qs.set('projectId', projectId);
    navigate(`${ROUTES.CHAT}?${qs.toString()}`);
  };

  const handleCreateProject = async (event) => {
    event.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    setProjectError('');
    try {
      const res = await createProjectMutation.mutateAsync({ name: trimmed });
      const createdId = res?.data?.project?.id;
      setNewProjectName('');
      setCreatingProject(false);
      if (createdId) {
        setExpandedProjects((prev) => ({ ...prev, [createdId]: true }));
        onNavigate?.();
        navigate(`/projects/${createdId}`);
      }
    } catch (error) {
      setProjectError(error?.message || 'Unable to create project.');
    }
  };

  const toggleProjectFolder = (projectId) => {
    setExpandedProjects((prev) => ({
      ...prev,
      [projectId]: !prev[projectId],
    }));
  };

  const handleDropOnProject = async (event, targetProjectId) => {
    event.preventDefault();
    setDropTargetKey(null);
    const payload = draggedChat;
    setDraggedChat(null);
    if (!payload?.conversationId || payload.projectId === targetProjectId) return;
    await moveChatMutation.mutateAsync({
      projectId: targetProjectId,
      conversationId: payload.conversationId,
    });
    setExpandedProjects((prev) => ({ ...prev, [targetProjectId]: true }));
  };

  const handleDropOnRecents = async (event) => {
    event.preventDefault();
    setDropTargetKey(null);
    const payload = draggedChat;
    setDraggedChat(null);
    if (!payload?.conversationId || !payload.projectId) return;
    await removeChatMutation.mutateAsync({
      projectId: payload.projectId,
      conversationId: payload.conversationId,
    });
  };

  return (
    <>
      <BrandedSidebarHeader
        railWindow="chat"
        folded={folded}
        onToggleFold={onToggleFold}
        onNavigate={onNavigate}
      />

      <div className={`cube-sidebar-scroll pb-3 ${folded ? 'px-2' : 'px-2.5'}`}>
        <SidebarSection folded={folded}>
          <SidebarTab
            icon={BarChart3}
            to={ROUTES.OVERVIEW}
            folded={folded}
            tooltip="Analytics & Visualization"
            selected={location.pathname === ROUTES.OVERVIEW}
            onClick={onNavigate}
          >
            Analytics &amp; Visualization
          </SidebarTab>
          <SidebarTab
            icon={SquarePen}
            folded={folded}
            tooltip="New Session"
            selected={isNewChatSelected}
            onClick={handleNewSession}
          >
            New Session
          </SidebarTab>
          <SidebarTab
            icon={Search}
            folded={folded}
            tooltip="Search Chats (Ctrl K)"
            onClick={() => setCommandMenuOpen(true)}
            rightSlot={
              <kbd className="rounded border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/75">
                Ctrl K
              </kbd>
            }
          >
            Search Chats
          </SidebarTab>
        </SidebarSection>

        <SidebarSection title="Agents" folded={folded}>
          <SidebarTab
            icon={Bot}
            to={ROUTES.AGENTS}
            folded={folded}
            tooltip="Explore Agents"
            selected={location.pathname === ROUTES.AGENTS}
            onClick={onNavigate}
          >
            Explore Agents
          </SidebarTab>
          <SidebarTab
            icon={Clock}
            to={ROUTES.SCHEDULED}
            folded={folded}
            tooltip="Scheduled"
            selected={location.pathname === ROUTES.SCHEDULED}
            onClick={onNavigate}
          >
            Scheduled
          </SidebarTab>
          <SidebarTab
            icon={SlidersHorizontal}
            to={ROUTES.CUSTOMIZE_ASSISTANT}
            folded={folded}
            tooltip="Customize"
            selected={location.pathname.startsWith('/customize')}
            onClick={onNavigate}
          >
            Customize
          </SidebarTab>
        </SidebarSection>

        <SidebarSection title="Knowledge" folded={folded}>
          <SidebarTab
            icon={Search}
            to={ROUTES.SEARCH}
            folded={folded}
            tooltip="Search Docs"
            selected={location.pathname === ROUTES.SEARCH}
            onClick={onNavigate}
          >
            Search Docs
          </SidebarTab>
          <SidebarTab
            icon={FileText}
            to={ROUTES.DOCUMENTS}
            folded={folded}
            tooltip="Documents"
            selected={location.pathname === ROUTES.DOCUMENTS}
            onClick={onNavigate}
          >
            Documents
          </SidebarTab>
          <SidebarTab
            icon={Database}
            to={ROUTES.KNOWLEDGE_BASE}
            folded={folded}
            tooltip="Knowledge Base"
            selected={location.pathname === ROUTES.KNOWLEDGE_BASE}
            onClick={onNavigate}
          >
            Knowledge Base
          </SidebarTab>
        </SidebarSection>

        {!folded && (
          <SidebarSection
            title="Projects"
            action={{
              icon: FolderPlus,
              label: 'New Project',
              onClick: () => setCreatingProject((prev) => !prev),
            }}
          >
            {creatingProject && (
              <div className="mb-1.5 px-1">
                <form onSubmit={handleCreateProject} className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Project name..."
                    className="h-7 min-w-0 flex-1 rounded-md border border-[var(--sidebar-border)] bg-[var(--sidebar-input-bg)] px-2 text-xs text-white placeholder:text-white/50 focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={createProjectMutation.isPending}
                    className="h-7 rounded-md bg-white/20 px-2 text-[11px] font-semibold text-white hover:bg-white/30"
                  >
                    Add
                  </button>
                </form>
                {projectError && <p className="mt-1 text-[11px] text-rose-300">{projectError}</p>}
              </div>
            )}

            {projects.length === 0 && !projectsQuery.isLoading ? (
              <SidebarTab icon={FolderPlus} onClick={() => setCreatingProject(true)}>
                New Project
              </SidebarTab>
            ) : (
              <div className="space-y-0.5">
                {projects.map((project) => {
                  const isExpanded = Boolean(expandedProjects[project.id]);
                  const isProjectRoute = location.pathname === `/projects/${project.id}`;
                  const isDropActive = dropTargetKey === `proj-${project.id}`;

                  return (
                    <div
                      key={project.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDropTargetKey(`proj-${project.id}`);
                      }}
                      onDragLeave={() => {
                        if (dropTargetKey === `proj-${project.id}`) setDropTargetKey(null);
                      }}
                      onDrop={(e) => handleDropOnProject(e, project.id)}
                      className={`rounded-lg transition-colors ${
                        isDropActive ? 'bg-white/15 ring-1 ring-white/40' : ''
                      }`}
                    >
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => toggleProjectFolder(project.id)}
                          aria-label={`Toggle ${project.name}`}
                          className="flex h-7 w-5 shrink-0 items-center justify-center rounded text-white/60 hover:text-white"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <SidebarTab
                            icon={isExpanded ? FolderOpen : Folder}
                            to={`/projects/${project.id}`}
                            selected={isProjectRoute}
                            onClick={onNavigate}
                            badge={
                              project.conversation_count > 0 ? (
                                <span className="text-[10px] text-white/60">
                                  {project.conversation_count}
                                </span>
                              ) : null
                            }
                          >
                            {project.name}
                          </SidebarTab>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-0.5 ml-4 space-y-0.5 border-l border-[var(--sidebar-border)] pl-2">
                          {project.conversations?.length ? (
                            project.conversations.map((conv) => {
                              const isSelected =
                                location.pathname === ROUTES.CHAT &&
                                activeConversationParam === conv.id;
                              return (
                                <div
                                  key={conv.id}
                                  draggable
                                  onDragStart={() =>
                                    setDraggedChat({
                                      conversationId: conv.id,
                                      projectId: project.id,
                                    })
                                  }
                                  onDragEnd={() => {
                                    setDraggedChat(null);
                                    setDropTargetKey(null);
                                  }}
                                  className="group/projchat relative flex items-center"
                                >
                                  <SidebarTab
                                    icon={MessageSquare}
                                    selected={isSelected}
                                    onClick={() => handleOpenConversation(conv.id, project.id)}
                                    rightSlot={
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        title="Move out to Recents"
                                        aria-label={`Remove ${conv.title} from project`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          removeChatMutation.mutate({
                                            projectId: project.id,
                                            conversationId: conv.id,
                                          });
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.stopPropagation();
                                            removeChatMutation.mutate({
                                              projectId: project.id,
                                              conversationId: conv.id,
                                            });
                                          }
                                        }}
                                        className="hidden rounded p-0.5 text-white/60 group-hover/projchat:inline-flex hover:text-white"
                                      >
                                        <FolderMinus className="h-3 w-3" />
                                      </span>
                                    }
                                  >
                                    {conv.title || 'Untitled conversation'}
                                  </SidebarTab>
                                </div>
                              );
                            })
                          ) : (
                            <p className="px-2 py-1 text-[11px] text-white/55">Drag chats here</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SidebarSection>
        )}

        {!folded && (
          <div
            onDragOver={(e) => {
              if (draggedChat?.projectId) {
                e.preventDefault();
                setDropTargetKey('recents');
              }
            }}
            onDragLeave={() => {
              if (dropTargetKey === 'recents') setDropTargetKey(null);
            }}
            onDrop={handleDropOnRecents}
            className={`rounded-lg transition-colors ${
              dropTargetKey === 'recents' ? 'bg-white/10' : ''
            }`}
          >
            <SidebarSection title="Recents">
              {conversationsQuery.isLoading ? (
                <div className="space-y-1.5 px-2 py-1">
                  <div className="h-6 animate-pulse rounded-md bg-white/10" />
                  <div className="h-6 animate-pulse rounded-md bg-white/10" />
                  <div className="h-6 animate-pulse rounded-md bg-white/10" />
                </div>
              ) : recentUnassigned.length === 0 ? (
                <p className="px-2.5 py-1.5 text-xs text-white/55">
                  Try sending a message! Your chat history will appear here.
                </p>
              ) : (
                recentUnassigned.slice(0, 20).map((conv) => {
                  const isSelected =
                    location.pathname === ROUTES.CHAT && activeConversationParam === conv.id;
                  return (
                    <div
                      key={conv.id}
                      draggable
                      onDragStart={() =>
                        setDraggedChat({ conversationId: conv.id, projectId: null })
                      }
                      onDragEnd={() => {
                        setDraggedChat(null);
                        setDropTargetKey(null);
                      }}
                      className="group/chat relative flex items-center"
                    >
                      <SidebarTab
                        icon={MessageSquare}
                        selected={isSelected}
                        onClick={() => handleOpenConversation(conv.id)}
                        rightSlot={
                          <span
                            role="button"
                            tabIndex={0}
                            aria-label={`Delete ${conv.title || 'conversation'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteConv({
                                id: conv.id,
                                title: conv.title || 'Untitled conversation',
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation();
                                setConfirmDeleteConv({
                                  id: conv.id,
                                  title: conv.title || 'Untitled conversation',
                                });
                              }
                            }}
                            className="hidden rounded p-0.5 text-white/60 group-hover/chat:inline-flex hover:bg-white/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </span>
                        }
                      >
                        {conv.title || 'Untitled conversation'}
                      </SidebarTab>
                    </div>
                  );
                })
              )}
            </SidebarSection>
          </div>
        )}
      </div>

      <SidebarFooter mode="workspace" folded={folded} onNavigate={onNavigate} />

      {confirmDeleteConv && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete conversation"
          onClick={() => !deleteConversationMutation.isPending && setConfirmDeleteConv(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cube-surface-elevated w-full max-w-sm rounded-2xl border border-[var(--border-02)] bg-[var(--background-neutral-00)] p-5 text-[var(--text-05)] shadow-[var(--shadow-box-02)] dark:bg-[var(--background-tint-02)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[var(--text-05)]">
                  Delete conversation?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-03)]">
                  Are you sure you want to permanently delete{' '}
                  <span className="font-medium text-[var(--text-05)]">
                    &ldquo;{confirmDeleteConv.title}&rdquo;
                  </span>
                  ? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleteConversationMutation.isPending}
                onClick={() => setConfirmDeleteConv(null)}
                className="cube-btn-secondary px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConversationMutation.isPending}
                onClick={handleConfirmDeleteConversation}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {deleteConversationMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
