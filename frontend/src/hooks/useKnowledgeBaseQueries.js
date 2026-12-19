import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { knowledgeBaseService } from '@/services/knowledgeBaseService';

export const KNOWLEDGE_BASE_QUERY_KEYS = {
  all: ['knowledge-bases'],
  list: ['knowledge-bases', 'list'],
  detail: (id) => ['knowledge-bases', 'detail', id],
  connectorTypes: ['connectors', 'types'],
  connectorConfigs: ['connectors', 'configs'],
  connectorOverview: (window = '24h') => ['connectors', 'overview', window],
  connectorRuns: (configId) => ['connectors', 'runs', configId],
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

export function useConnectorConfigsQuery(options = {}) {
  return useQuery({
    queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorConfigs,
    queryFn: () => knowledgeBaseService.listConnectorConfigs({ limit: 50, offset: 0 }),
    ...options,
  });
}

export function useCreateConnectorConfigMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => knowledgeBaseService.createConnectorConfig(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorConfigs });
      queryClient.invalidateQueries({ queryKey: ['connectors', 'overview'] });
    },
  });
}

export function useUpdateConnectorConfigMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => knowledgeBaseService.updateConnectorConfig(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorConfigs });
      queryClient.invalidateQueries({ queryKey: ['connectors', 'overview'] });
    },
  });
}

export function useDeleteConnectorConfigMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => knowledgeBaseService.deleteConnectorConfig(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorConfigs });
      queryClient.invalidateQueries({ queryKey: ['connectors', 'overview'] });
    },
  });
}

export function useSyncConnectorConfigMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (configId) => knowledgeBaseService.syncConnectorConfig(configId),
    onSuccess: (_, configId) => {
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorConfigs });
      queryClient.invalidateQueries({ queryKey: ['connectors', 'overview'] });
      queryClient.invalidateQueries({
        queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorRuns(configId),
      });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useConnectorRunsQuery(configId, options = {}) {
  return useQuery({
    queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorRuns(configId),
    queryFn: () => knowledgeBaseService.listConnectorRuns(configId, { limit: 10, offset: 0 }),
    enabled: Boolean(configId),
    ...options,
  });
}

export function useIndexingOverviewQuery(window = '24h', options = {}) {
  return useQuery({
    queryKey: KNOWLEDGE_BASE_QUERY_KEYS.connectorOverview(window),
    queryFn: () => knowledgeBaseService.getIndexingOverview(window),
    refetchInterval: (query) => {
      const data = query.state.data?.data;
      const active =
        (data?.running_connectors || 0) > 0 || (data?.pending_docs_count || 0) > 0;
      return active ? 4000 : false;
    },
    ...options,
  });
}
