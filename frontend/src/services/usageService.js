import { apiClient } from '@/services/apiClient';

export const usageService = {
  async getAdminUsage(days = 30) {
    return apiClient.get('/admin/usage', { params: { days } });
  },

  async exportAdminUsageCsv(days = 30) {
    return apiClient.get('/admin/usage/export', {
      params: { days },
      responseType: 'blob',
    });
  },

  async getPersonalUsage(days = 30) {
    return apiClient.get('/usage/me', { params: { days } });
  },

  async getSpendingLimits() {
    return apiClient.get('/admin/spending-limits');
  },

  async updateSpendingLimits(payload) {
    return apiClient.put('/admin/spending-limits', payload);
  },
};
