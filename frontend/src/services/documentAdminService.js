import { apiClient } from '@/services/apiClient';

export const documentAdminService = {
  async listDocumentSets({ q, limit = 100, offset = 0 } = {}) {
    const params = { limit, offset };
    if (q && q.trim()) params.q = q.trim();
    return apiClient.get('/document-sets', { params });
  },

  async getDocumentSet(setId) {
    return apiClient.get(`/document-sets/${setId}`);
  },

  async createDocumentSet(payload) {
    return apiClient.post('/document-sets', payload);
  },

  async updateDocumentSet(setId, payload) {
    return apiClient.patch(`/document-sets/${setId}`, payload);
  },

  async deleteDocumentSet(setId) {
    return apiClient.delete(`/document-sets/${setId}`);
  },

  async getIndexSettings() {
    return apiClient.get('/admin/index-settings');
  },

  async updateIndexSettings(config) {
    return apiClient.patch('/admin/index-settings', { config });
  },

  async searchDocumentsForExplorer(payload) {
    return apiClient.post('/search', payload);
  },
};
