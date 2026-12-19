import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Database,
  FileText,
  Folder,
  FolderMinus,
  FolderOpen,
  FolderPlus,
  Home,
  MessageSquare,
  Search,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useConversationsQuery, useDeleteConversationMutation } from '@/hooks/useChatQueries';
import { useHealthQuery } from '@/hooks/useHealthQuery';
import {
  useCreateProjectMutation,
  useMoveConversationToProjectMutation,
  useProjectsQuery,
  useRemoveConversationFromProjectMutation,
} from '@/hooks/useProjectQueries';
import { useAppStore } from '@/store/useAppStore';
import {
  BrandedSidebarHeader,
  SidebarSection,
  SidebarTab,
} from '@/components/layout/sidebars/SidebarPrimitives';

export function ChatSidebarContent({ onNavigate }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { setCommandMenuOpen, triggerNewChatSession } = useAppStore();
  const { data: healthData, isLoading: healthLoading, isError: healthError } = useHealthQuery();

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

  const projects = projectsQuery.data?.data || [];
  const allConversations = conversationsQuery.data?.data?.items || [];
  const recentUnassigned = allConversations.filter((c) => !c.project_id);

  const searchParams = new URLSearchParams(location.search);
  const activeConversationParam = searchParams.get('conversation');
  const activeProjectParam = searchParams.get('projectId');
  const isNewChatSelected =
    location.pathname === ROUTES.CHAT && !activeConversationParam && !activeProjectParam;

  const handleNewSession = () => {
    triggerNewChatSession();
    onNavigate?.();
    navigate(ROUTES.CHAT);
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

  const dotClass = healthLoading ? 'bg-amber-500' : healthError ? 'bg-rose-500' : 'bg-emerald-500';
  const statusText = healthLoading
    ? 'Checking services...'
    : healthError
      ? 'Backend offline'
      : healthData
        ? 'All systems online'
        : 'All systems online';

  return (
    <>
      <BrandedSidebarHeader railWindow="chat" onNavigate={onNavigate}>
        <SidebarTab icon={SquarePen} selected={isNewChatSelected} onClick={handleNewSession}>
          New Session
        </SidebarTab>
        <SidebarTab
          icon={Search}
          onClick={() => setCommandMenuOpen(true)}
          rightSlot={
            <kbd className="rounded border border-[var(--border-01)] bg-[var(--background-tint-01)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-02)]">
              Ctrl K
            </kbd>
          }
        >
          Search Chats
        </SidebarTab>
      </BrandedSidebarHeader>

      <div className="cube-sidebar-scroll px-2.5 pb-3">
        <SidebarSection title="Workspace">
          <SidebarTab
            icon={Home}
            to={ROUTES.OVERVIEW}
            selected={location.pathname === ROUTES.OVERVIEW}
            onClick={onNavigate}
          >
            Overview
          </SidebarTab>
          <SidebarTab
            icon={Search}
            to={ROUTES.SEARCH}
            selected={location.pathname === ROUTES.SEARCH}
            onClick={onNavigate}
          >
            Search Docs
          </SidebarTab>
          <SidebarTab
            icon={FileText}
            to={ROUTES.DOCUMENTS}
            selected={location.pathname === ROUTES.DOCUMENTS}
            onClick={onNavigate}
          >
            Documents
          </SidebarTab>
          <SidebarTab
            icon={Database}
            to={ROUTES.KNOWLEDGE_BASE}
            selected={location.pathname === ROUTES.KNOWLEDGE_BASE}
            onClick={onNavigate}
          >
            Knowledge Base
          </SidebarTab>
        </SidebarSection>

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
                  className="h-7 min-w-0 flex-1 rounded-md border border-[var(--border-02)] bg-[var(--background-neutral-00)] px-2 text-xs text-[var(--text-05)] focus:border-[var(--theme-primary-05)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={createProjectMutation.isPending}
                  className="h-7 rounded-md bg-[var(--theme-primary-05)] px-2 text-[11px] font-semibold text-white"
                >
                  Add
                </button>
              </form>
              {projectError && <p className="mt-1 text-[11px] text-rose-500">{projectError}</p>}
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
                      isDropActive
                        ? 'bg-[var(--background-tint-03)] ring-1 ring-[var(--theme-primary-05)]'
                        : ''
                    }`}
                  >
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => toggleProjectFolder(project.id)}
                        aria-label={`Toggle ${project.name}`}
                        className="flex h-7 w-5 shrink-0 items-center justify-center rounded text-[var(--text-02)] hover:text-[var(--text-05)]"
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
                              <span className="text-[10px] text-[var(--text-02)]">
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
                      <div className="mt-0.5 ml-4 space-y-0.5 border-l border-[var(--border-01)] pl-2">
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
                                      className="hidden rounded p-0.5 text-[var(--text-02)] group-hover/projchat:inline-flex hover:text-[var(--text-05)]"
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
                          <p className="px-2 py-1 text-[11px] text-[var(--text-02)]">
                            Drag chats here
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SidebarSection>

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
            dropTargetKey === 'recents' ? 'bg-[var(--background-tint-03)]' : ''
          }`}
        >
          <SidebarSection title="Recents">
            {conversationsQuery.isLoading ? (
              <div className="space-y-1.5 px-2 py-1">
                <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
                <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
                <div className="h-6 animate-pulse rounded-md bg-[var(--background-tint-03)]" />
              </div>
            ) : recentUnassigned.length === 0 ? (
              <p className="px-2.5 py-1.5 text-xs text-[var(--text-02)]">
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
                    onDragStart={() => setDraggedChat({ conversationId: conv.id, projectId: null })}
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
                            deleteConversationMutation.mutate(conv.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation();
                              deleteConversationMutation.mutate(conv.id);
                            }
                          }}
                          className="hidden rounded p-0.5 text-[var(--text-02)] group-hover/chat:inline-flex hover:bg-[var(--background-tint-04)] hover:text-rose-500"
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
      </div>

      <div className="shrink-0 border-t border-[var(--border-01)] px-2.5 py-2.5">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-01)] bg-[var(--background-neutral-00)] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-[var(--text-05)]">CUBE Core</p>
              <p className="truncate text-[10px] text-[var(--text-03)]">{statusText}</p>
            </div>
          </div>
          <Activity className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary-05)]" />
        </div>
      </div>
    </>
  );
}
