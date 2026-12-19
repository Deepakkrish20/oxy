import { apiClient } from '@/services/apiClient';

export const automationsService = {
  async listAutomations() {
    return apiClient.get('/automations');
  },

  async createAutomation(payload) {
    return apiClient.post('/automations', payload);
  },

  async updateAutomation(id, payload) {
    return apiClient.patch(`/automations/${id}`, payload);
  },

  async runAutomationNow(id) {
    return apiClient.post(`/automations/${id}/run`, {}, { timeout: 120000 });
  },

  async deleteAutomation(id) {
    return apiClient.delete(`/automations/${id}`);
  },
};
