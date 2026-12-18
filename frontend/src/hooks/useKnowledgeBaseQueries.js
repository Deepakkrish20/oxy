import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { knowledgeBaseService } from '@/services/knowledgeBaseService';

export const KNOWLEDGE_BASE_QUERY_KEYS = {
  all: ['knowledge-bases'],
  list: ['knowledge-bases', 'list'],
  detail: (id) => ['knowledge-bases', 'detail', id],
  connectorTypes: ['connectors', 'types'],
};

export function useKnowledgeBasesQuery(options = {}) {
  return useQuery({
    queryKey: KNOWLEDGE_BASE_QUERY_KEYS.list,
    queryFn: () => knowledgeBaseService.listKnowledgeBases({ limit: 50, offset: 0 }),
    ...options,
  });
}

export function useCreateKnowledgeBaseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => knowledgeBaseService.createKnowledgeBase(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useUpdateKnowledgeBaseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => knowledgeBaseService.updateKnowledgeBase(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useDeleteKnowledgeBaseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => knowledgeBaseService.deleteKnowledgeBase(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
  });
}

export function useConnectorTypesQuery(options = {}) {
  return useQuery({
    queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorTypes,
    queryFn: () => knowledgeBaseService.listConnectorTypes(),
    ...options,
  });
}

export function useSyncConnectorMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => knowledgeBaseService.syncConnector(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}
