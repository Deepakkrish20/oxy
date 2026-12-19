import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CHAT_QUERY_KEYS } from '@/hooks/useChatQueries';
import { automationsService } from '@/services/automationsService';

export const AUTOMATION_QUERY_KEYS = {
  all: ['automations'],
};

export function useAutomationsQuery(options = {}) {
  return useQuery({
    queryKey: AUTOMATION_QUERY_KEYS.all,
    queryFn: () => automationsService.listAutomations(),
    ...options,
  });
}

export function useCreateAutomationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => automationsService.createAutomation(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEYS.all });
    },
  });
}

export function useUpdateAutomationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => automationsService.updateAutomation(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEYS.all });
    },
  });
}

export function useRunAutomationNowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => automationsService.runAutomationNow(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEYS.conversationsRoot });
    },
  });
}

export function useDeleteAutomationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => automationsService.deleteAutomation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AUTOMATION_QUERY_KEYS.all });
    },
  });
}
