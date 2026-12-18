import { apiClient } from '@/services/apiClient';

export const documentsService = {
  async listDocuments({ knowledgeBaseId, limit = 50, offset = 0 } = {}) {
    const params = { limit, offset };
    if (knowledgeBaseId) {
      params.knowledge_base_id = knowledgeBaseId;
    }
    return apiClient.get('/documents', { params });
  },

  async getDocument(documentId) {
    return apiClient.get(`/documents/${documentId}`);
  },

  async uploadDocument({ knowledgeBaseId, file, title }) {
    const formData = new FormData();
    formData.append('knowledge_base_id', knowledgeBaseId);
    formData.append('file', file);
    if (title && title.trim()) {
      formData.append('title', title.trim());
    }

    return apiClient.post('/documents/upload', formData, {
      timeout: 60000,
    });
  },

  async deleteDocument(documentId) {
    return apiClient.delete(`/documents/${documentId}`);
  },
};
