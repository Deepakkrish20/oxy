import { apiClient } from '@/services/apiClient';

export const researchService = {
  async executePythonCode({ code, timeoutSeconds = 5.0 }) {
    return apiClient.post(
      '/research/execute-code',
      { code, timeout_seconds: timeoutSeconds },
      { timeout: 20000 }
    );
  },

  async runDeepResearch(payload) {
    return apiClient.post('/research/run', payload, { timeout: 120000 });
  },

  async getSandboxStatus() {
    return apiClient.get('/admin/sandbox-status');
  },

  async getMessageArtifact(messageId, artifactIndex) {
    return apiClient.get(`/research/artifacts/${messageId}/${artifactIndex}`);
  },
};
