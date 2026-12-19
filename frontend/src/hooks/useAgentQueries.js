import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { agentsService } from '@/services/agentsService';
import { searchService } from '@/services/searchService';

export const AGENT_QUERY_KEYS = {
  all: ['agents'],
  tools: ['agents', 'tools'],
  list: (includeInactive = false) => ['agents', 'list', includeInactive],
};

export function useAgentToolsQuery(options = {}) {
  return useQuery({
    queryKey: AGENT_QUERY_KEYS.tools,
    queryFn: () => agentsService.listTools(),
    ...options,
  });
}

export function useAgentsQuery({ includeInactive = false } = {}, options = {}) {
  return useQuery({
    queryKey: AGENT_QUERY_KEYS.list(includeInactive),
    queryFn: () => agentsService.listAgents({ includeInactive, limit: 50, offset: 0 }),
    ...options,
  });
}

export function useCreateAgentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => agentsService.createAgent(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AGENT_QUERY_KEYS.all });
    },
  });
}

export function useUpdateAgentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => agentsService.updateAgent(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AGENT_QUERY_KEYS.all });
    },
  });
}

export function useUpdateAgentPrioritiesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (priorities) => agentsService.updateAgentPriorities(priorities),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AGENT_QUERY_KEYS.all });
    },
  });
}

export function useDeleteAgentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => agentsService.deleteAgent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: AGENT_QUERY_KEYS.all });
    },
  });
}

export function useSemanticSearchMutation() {
  return useMutation({
    mutationFn: (payload) => searchService.semanticSearch(payload),
  });
}
