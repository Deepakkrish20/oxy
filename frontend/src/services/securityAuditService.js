import { apiClient } from '@/services/apiClient';

export const securityAuditService = {
  getSecurityConfig: () => apiClient.get('/admin/security'),
  updateSecurityConfig: (payload) => apiClient.patch('/admin/security', payload),

  getAuditStreamStatus: () => apiClient.get('/admin/audit-logs/status'),
  listAuditLogs: (params = {}) => apiClient.get('/admin/audit-logs', { params }),
  exportAuditLogsCsv: (params = {}) =>
    apiClient.get('/admin/audit-logs/export', {
      params,
      responseType: 'blob',
    }),
};
