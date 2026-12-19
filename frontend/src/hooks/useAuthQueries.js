import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services/authService';

export const AUTH_QUERY_KEYS = {
  me: ['auth', 'me'],
  pats: ['auth', 'pats'],
  adminUsers: (q = '') => ['admin', 'users', q],
  adminUsersRoot: ['admin', 'users'],
  adminRoles: ['admin', 'roles'],
  adminGroups: ['admin', 'groups'],
  serviceKeys: ['admin', 'service-keys'],
};

export function useMeQuery(options = {}) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.me,
    queryFn: () => authService.getMe(),
    retry: false,
    ...options,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.updateMe(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.me });
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (payload) => authService.changePassword(payload),
  });
}

export function usePatsQuery(options = {}) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.pats,
    queryFn: () => authService.listPats(),
    ...options,
  });
}

export function useCreatePatMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.createPat(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.pats });
    },
  });
}

export function useRevokePatMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patId) => authService.revokePat(patId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.pats });
    },
  });
}

export function useAdminUsersQuery(q = '', options = {}) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.adminUsers(q),
    queryFn: () => authService.listAdminUsers(q),
    ...options,
  });
}

export function useInviteAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.inviteAdminUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminUsersRoot });
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminRoles });
    },
  });
}

export function useUpdateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, payload }) => authService.updateAdminUser(userId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminUsersRoot });
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminRoles });
    },
  });
}

export function useAdminRolesQuery(options = {}) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.adminRoles,
    queryFn: () => authService.listAdminRoles(),
    ...options,
  });
}

export function useCreateAdminRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.createAdminRole(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminRoles });
    },
  });
}

export function useUpdateAdminRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, payload }) => authService.updateAdminRole(roleId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminRoles });
    },
  });
}

export function useAdminGroupsQuery(options = {}) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.adminGroups,
    queryFn: () => authService.listAdminGroups(),
    ...options,
  });
}

export function useCreateAdminGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.createAdminGroup(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminGroups });
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminUsersRoot });
    },
  });
}

export function useUpdateAdminGroupMembersMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ groupId, userIds }) => authService.updateAdminGroupMembers(groupId, userIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminGroups });
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminUsersRoot });
    },
  });
}

export function useDeleteAdminGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (groupId) => authService.deleteAdminGroup(groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminGroups });
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.adminUsersRoot });
    },
  });
}

export function useServiceKeysQuery(options = {}) {
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.serviceKeys,
    queryFn: () => authService.listServiceKeys(),
    ...options,
  });
}

export function useCreateServiceKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.createServiceKey(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.serviceKeys });
    },
  });
}

export function useRevokeServiceKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId) => authService.revokeServiceKey(keyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.serviceKeys });
    },
  });
}

export function useUserPreferencesQuery(options = {}) {
  return useQuery({
    queryKey: ['auth', 'preferences'],
    queryFn: () => authService.getPreferences(),
    ...options,
  });
}

export function useUpdateUserPreferencesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authService.updatePreferences(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'preferences'] });
    },
  });
}
