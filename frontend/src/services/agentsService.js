import { apiClient } from '@/services/apiClient';

export const agentsService = {
  async listTools() {
    return apiClient.get('/agents/tools');
  },

  async listAgents({ includeInactive = false, limit = 50, offset = 0 } = {}) {
    return apiClient.get('/agents', {
      params: {
        include_inactive: includeInactive,
        limit,
        offset,
      },
    });
  },

  async getAgent(agentId) {
    return apiClient.get(`/agents/${agentId}`);
  },

  async createAgent(payload) {
    return apiClient.post('/agents', payload);
  },

  async updateAgent(agentId, payload) {
    return apiClient.patch(`/agents/${agentId}`, payload);
  },

  async updateAgentPriorities(priorities) {
    return apiClient.patch('/agents/priorities', { priorities });
  },

  async deleteAgent(agentId) {
    return apiClient.delete(`/agents/${agentId}`);
  },
};
