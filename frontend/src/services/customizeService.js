import { apiClient } from '@/services/apiClient';

export const customizeService = {
  async listSkills({ includeBuiltin = true, enabledOnly = false } = {}) {
    return apiClient.get('/skills', {
      params: {
        include_builtin: includeBuiltin,
        enabled_only: enabledOnly,
      },
    });
  },

  async createSkill(payload) {
    return apiClient.post('/skills', payload);
  },

  async importSkillMarkdown(payload) {
    return apiClient.post('/skills/import-markdown', payload);
  },

  async updateSkill(skillId, payload) {
    return apiClient.patch(`/skills/${skillId}`, payload);
  },

  async deleteSkill(skillId) {
    return apiClient.delete(`/skills/${skillId}`);
  },

  async listIntegrations() {
    return apiClient.get('/integrations');
  },

  async createIntegration(payload) {
    return apiClient.post('/integrations', payload);
  },

  async updateIntegration(integrationId, payload) {
    return apiClient.patch(`/integrations/${integrationId}`, payload);
  },

  async probeIntegrationPreview(payload) {
    return apiClient.post('/integrations/probe', payload, { timeout: 12000 });
  },

  async probeSavedIntegration(integrationId) {
    return apiClient.post(`/integrations/${integrationId}/probe`, {}, { timeout: 12000 });
  },

  async deleteIntegration(integrationId) {
    return apiClient.delete(`/integrations/${integrationId}`);
  },
};
