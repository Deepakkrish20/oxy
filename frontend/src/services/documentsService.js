import { apiClient } from '@/services/apiClient';

export const documentsService = {
  async listDocuments({ knowledgeBaseId, status, visibility, q, limit = 50, offset = 0 } = {}) {
    const params = { limit, offset };
    if (knowledgeBaseId) params.knowledge_base_id = knowledgeBaseId;
    if (status && status !== 'all') params.status = status;
    if (visibility && visibility !== 'all') params.visibility = visibility;
    if (q && q.trim()) params.q = q.trim();
    return apiClient.get('/documents', { params });
  },

  async getDocument(documentId) {
    return apiClient.get(`/documents/${documentId}`);
  },

  async uploadDocument({ knowledgeBaseId, file, title, deduplicate = false }) {
    const formData = new FormData();
    formData.append('knowledge_base_id', knowledgeBaseId);
    formData.append('file', file);
    if (title && title.trim()) {
      formData.append('title', title.trim());
    }
    formData.append('deduplicate', deduplicate ? 'true' : 'false');

    return apiClient.post('/documents/upload', formData, {
      timeout: 60000,
    });
  },

  async uploadBatch({ knowledgeBaseId, files, deduplicate = false }) {
    const formData = new FormData();
    formData.append('knowledge_base_id', knowledgeBaseId);
    formData.append('deduplicate', deduplicate ? 'true' : 'false');
    for (const file of files) {
      formData.append('files', file);
    }
    return apiClient.post('/documents/upload-batch', formData, {
      timeout: 120000,
    });
  },

  async updateDocument(documentId, payload) {
    return apiClient.patch(`/documents/${documentId}`, payload);
  },

  async reindexDocument(documentId) {
    return apiClient.post(`/documents/${documentId}/reindex`);
  },

  async reindexAll({ knowledgeBaseId = null, includeIndexed = true, failedOnly = false } = {}) {
    return apiClient.post('/documents/reindex-all', {
      knowledge_base_id: knowledgeBaseId,
      include_indexed: includeIndexed,
      failed_only: failedOnly,
    });
  },

  async listDocumentChunks(documentId, { limit = 50, offset = 0 } = {}) {
    return apiClient.get(`/documents/${documentId}/chunks`, {
      params: { limit, offset },
    });
  },

  async downloadDocumentBlob(documentId) {
    return apiClient.get(`/documents/${documentId}/download`, {
      responseType: 'blob',
    });
  },

  async deleteDocument(documentId) {
    return apiClient.delete(`/documents/${documentId}`);
  },
};
