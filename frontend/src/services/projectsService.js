import { apiClient } from '@/services/apiClient';

export const projectsService = {
  listProjects: () => apiClient.get('/projects'),
  getProjectDetail: (projectId) => apiClient.get(`/projects/${projectId}`),
  createProject: (payload) => apiClient.post('/projects', payload),
  updateProject: (projectId, payload) => apiClient.patch(`/projects/${projectId}`, payload),
  deleteProject: (projectId) => apiClient.delete(`/projects/${projectId}`),
  reorderProjects: (projectIds) => apiClient.post('/projects/reorder', { project_ids: projectIds }),

  moveConversationToProject: (projectId, conversationId) =>
    apiClient.post(`/projects/${projectId}/conversations/${conversationId}`),
  removeConversationFromProject: (projectId, conversationId) =>
    apiClient.delete(`/projects/${projectId}/conversations/${conversationId}`),

  uploadProjectFile: (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post(`/projects/${projectId}/files`, formData);
  },
  attachExistingDocument: (projectId, documentId) =>
    apiClient.post(`/projects/${projectId}/files/attach`, { document_id: documentId }),
  detachProjectFile: (projectId, documentId) =>
    apiClient.delete(`/projects/${projectId}/files/${documentId}`),
};
