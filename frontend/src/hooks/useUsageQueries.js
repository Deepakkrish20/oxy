import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usageService } from '@/services/usageService';

export const USAGE_QUERY_KEYS = {
  adminUsage: (days = 30) => ['admin', 'usage', days],
  personalUsage: (days = 30) => ['usage', 'me', days],
  spendingLimits: ['admin', 'spending-limits'],
};

export function useAdminUsageQuery(days = 30, options = {}) {
  return useQuery({
    queryKey: USAGE_QUERY_KEYS.adminUsage(days),
    queryFn: () => usageService.getAdminUsage(days),
    ...options,
  });
}

export function usePersonalUsageQuery(days = 30, options = {}) {
  return useQuery({
    queryKey: USAGE_QUERY_KEYS.personalUsage(days),
    queryFn: () => usageService.getPersonalUsage(days),
    ...options,
  });
}

export function useSpendingLimitsQuery(options = {}) {
  return useQuery({
    queryKey: USAGE_QUERY_KEYS.spendingLimits,
    queryFn: () => usageService.getSpendingLimits(),
    ...options,
  });
}

export function useUpdateSpendingLimitsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => usageService.updateSpendingLimits(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: USAGE_QUERY_KEYS.spendingLimits });
    },
  });
}
