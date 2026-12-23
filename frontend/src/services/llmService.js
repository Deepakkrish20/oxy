import { apiClient } from '@/services/apiClient';

export const llmService = {
  async listProviders() {
    return apiClient.get('/llm-providers');
  },

  async listModelCatalog() {
    return apiClient.get('/llm-providers/models');
  },

  async createProvider(payload) {
    return apiClient.post('/llm-providers', payload);
  },

  async updateProvider(providerId, payload) {
    return apiClient.patch(`/llm-providers/${providerId}`, payload);
  },

  async deleteProvider(providerId) {
    return apiClient.delete(`/llm-providers/${providerId}`);
  },

  async testProvider(payload) {
    return apiClient.post('/llm-providers/test', payload);
  },

  async getPublicWorkspaceConfig() {
    return apiClient.get('/workspace-settings/public');
  },

  async getAdminWorkspaceSettings() {
    return apiClient.get('/admin/workspace-settings');
  },

  async updateAdminWorkspaceSettings(payload) {
    return apiClient.patch('/admin/workspace-settings', payload);
  },

  async testWebSearchProvider(payload) {
    return apiClient.post('/admin/workspace-settings/web-search/test', payload);
  },

  async getAdminBranding() {
    return apiClient.get('/admin/branding');
  },

  async updateAdminBranding(payload) {
    return apiClient.patch('/admin/branding', payload);
  },

  async getImageGenConfig() {
    return apiClient.get('/admin/image-generation');
  },

  async updateImageGenConfig(payload) {
    return apiClient.patch('/admin/image-generation', payload);
  },

  async testImageGenConfig(payload) {
    return apiClient.post('/admin/image-generation/test', payload);
  },
};
