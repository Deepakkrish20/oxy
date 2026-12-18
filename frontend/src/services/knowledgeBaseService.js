import { apiClient } from '@/services/apiClient';

export const knowledgeBaseService = {
  async listKnowledgeBases({ limit = 50, offset = 0 } = {}) {
    return apiClient.get('/knowledge-bases', {
      params: { limit, offset },
    });
  },

  async getKnowledgeBase(knowledgeBaseId) {
    return apiClient.get(`/knowledge-bases/${knowledgeBaseId}`);
  },

  async createKnowledgeBase(payload) {
    return apiClient.post('/knowledge-bases', payload);
  },

  async updateKnowledgeBase(knowledgeBaseId, payload) {
    return apiClient.patch(`/knowledge-bases/${knowledgeBaseId}`, payload);
  },

  async deleteKnowledgeBase(knowledgeBaseId) {
    return apiClient.delete(`/knowledge-bases/${knowledgeBaseId}`);
  },

  async listConnectorTypes() {
    return apiClient.get('/connectors/types');
  },

  async syncConnector(payload) {
    return apiClient.post('/connectors/sync', payload, { timeout: 60000 });
  },
};
