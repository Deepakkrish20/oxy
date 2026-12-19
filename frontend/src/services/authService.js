import { apiClient } from '@/services/apiClient';

export const authService = {
  register: (payload) => apiClient.post('/auth/register', payload),
  login: (payload) => apiClient.post('/auth/login', payload),
  refresh: (refreshToken) => apiClient.post('/auth/refresh', { refresh_token: refreshToken }),
  logout: () => apiClient.post('/auth/logout'),
  getMe: () => apiClient.get('/auth/me'),
  updateMe: (payload) => apiClient.patch('/auth/me', payload),
  getPreferences: () => apiClient.get('/auth/preferences'),
  updatePreferences: (payload) => apiClient.patch('/auth/preferences', payload),
  changePassword: (payload) => apiClient.post('/auth/password', payload),

  listPats: () => apiClient.get('/auth/pats'),
  createPat: (payload) => apiClient.post('/auth/pats', payload),
  revokePat: (patId) => apiClient.delete(`/auth/pats/${patId}`),

  listAdminUsers: (q = '') => apiClient.get('/admin/users', { params: q ? { q } : undefined }),
  inviteAdminUser: (payload) => apiClient.post('/admin/users', payload),
  updateAdminUser: (userId, payload) => apiClient.patch(`/admin/users/${userId}`, payload),
  listAdminRoles: () => apiClient.get('/admin/roles'),
  createAdminRole: (payload) => apiClient.post('/admin/roles', payload),
  updateAdminRole: (roleId, payload) => apiClient.patch(`/admin/roles/${roleId}`, payload),

  listAdminGroups: () => apiClient.get('/admin/groups'),
  createAdminGroup: (payload) => apiClient.post('/admin/groups', payload),
  updateAdminGroupMembers: (groupId, userIds) =>
    apiClient.put(`/admin/groups/${groupId}/members`, { user_ids: userIds }),
  deleteAdminGroup: (groupId) => apiClient.delete(`/admin/groups/${groupId}`),

  listServiceKeys: () => apiClient.get('/admin/service-accounts'),
  createServiceKey: (payload) => apiClient.post('/admin/service-accounts', payload),
  revokeServiceKey: (keyId) => apiClient.delete(`/admin/service-accounts/${keyId}`),
};
