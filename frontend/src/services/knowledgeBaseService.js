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

  async listConnectorConfigs({ knowledgeBaseId, limit = 50, offset = 0 } = {}) {
    const params = { limit, offset };
    if (knowledgeBaseId) {
      params.knowledge_base_id = knowledgeBaseId;
    }
    return apiClient.get('/connectors/configs', { params });
  },

  async createConnectorConfig(payload) {
    return apiClient.post('/connectors/configs', payload);
  },

  async updateConnectorConfig(configId, payload) {
    return apiClient.patch(`/connectors/configs/${configId}`, payload);
  },

  async deleteConnectorConfig(configId) {
    return apiClient.delete(`/connectors/configs/${configId}`);
  },

  async syncConnectorConfig(configId) {
    return apiClient.post(`/connectors/configs/${configId}/sync`, {}, { timeout: 60000 });
  },

  async listConnectorRuns(configId, { limit = 10, offset = 0 } = {}) {
    return apiClient.get(`/connectors/configs/${configId}/runs`, {
      params: { limit, offset },
    });
  },

  async getIndexingOverview(window = '24h') {
    return apiClient.get('/connectors/overview', { params: { window } });
  },
};
