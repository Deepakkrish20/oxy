import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { securityAuditService } from '@/services/securityAuditService';

export const SECURITY_AUDIT_KEYS = {
  securityConfig: ['admin', 'security-config'],
  auditStatus: ['admin', 'audit-logs', 'status'],
  auditLogsRoot: ['admin', 'audit-logs', 'list'],
  auditLogs: (params) => ['admin', 'audit-logs', 'list', params],
};

export function useSecurityConfigQuery(options = {}) {
  return useQuery({
    queryKey: SECURITY_AUDIT_KEYS.securityConfig,
    queryFn: () => securityAuditService.getSecurityConfig(),
    ...options,
  });
}

export function useUpdateSecurityConfigMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => securityAuditService.updateSecurityConfig(payload),
    onSuccess: (res) => {
      if (res) {
        queryClient.setQueryData(SECURITY_AUDIT_KEYS.securityConfig, res);
      } else {
        queryClient.invalidateQueries({ queryKey: SECURITY_AUDIT_KEYS.securityConfig });
      }
      queryClient.invalidateQueries({ queryKey: SECURITY_AUDIT_KEYS.auditStatus });
      queryClient.invalidateQueries({ queryKey: SECURITY_AUDIT_KEYS.auditLogsRoot });
    },
  });
}

export function useAuditStreamStatusQuery(options = {}) {
  return useQuery({
    queryKey: SECURITY_AUDIT_KEYS.auditStatus,
    queryFn: () => securityAuditService.getAuditStreamStatus(),
    ...options,
  });
}

export function useAuditLogsQuery(params = {}, options = {}) {
  return useQuery({
    queryKey: SECURITY_AUDIT_KEYS.auditLogs(params),
    queryFn: () => securityAuditService.listAuditLogs(params),
    ...options,
  });
}
