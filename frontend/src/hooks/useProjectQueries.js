import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CHAT_QUERY_KEYS } from '@/hooks/useChatQueries';
import { projectsService } from '@/services/projectsService';

export const PROJECTS_QUERY_KEYS = {
  all: ['projects'],
  list: ['projects', 'list'],
  detail: (projectId) => ['projects', 'detail', projectId],
};

export function useProjectsQuery(options = {}) {
  return useQuery({
    queryKey: PROJECTS_QUERY_KEYS.list,
    queryFn: () => projectsService.listProjects(),
    ...options,
  });
}

export function useProjectDetailQuery(projectId, options = {}) {
  return useQuery({
    queryKey: PROJECTS_QUERY_KEYS.detail(projectId),
    queryFn: () => projectsService.getProjectDetail(projectId),
    enabled: Boolean(projectId),
    ...options,
  });
}

export function useCreateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => projectsService.createProject(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.all });
    },
  });
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, payload }) => projectsService.updateProject(projectId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.all });
    },
  });
}

export function useDeleteProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId) => projectsService.deleteProject(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
    },
  });
}

export function useMoveConversationToProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, conversationId }) =>
      projectsService.moveConversationToProject(projectId, conversationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
    },
  });
}

export function useRemoveConversationFromProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, conversationId }) =>
      projectsService.removeConversationFromProject(projectId, conversationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
    },
  });
}

export function useUploadProjectFileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, file }) => projectsService.uploadProjectFile(projectId, file),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.detail(projectId) });
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.list });
    },
  });
}

export function useAttachExistingDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, documentId }) =>
      projectsService.attachExistingDocument(projectId, documentId),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.detail(projectId) });
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.list });
    },
  });
}

export function useDetachProjectFileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, documentId }) =>
      projectsService.detachProjectFile(projectId, documentId),
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.detail(projectId) });
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEYS.list });
    },
  });
}
