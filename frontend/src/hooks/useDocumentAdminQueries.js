import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentAdminService } from '@/services/documentAdminService';
import { documentsService } from '@/services/documentsService';
import { KNOWLEDGE_BASE_QUERY_KEYS } from '@/hooks/useKnowledgeBaseQueries';

export const DOCUMENT_ADMIN_QUERY_KEYS = {
  documentSets: (q = '') => ['document-sets', q || ''],
  indexSettings: ['admin', 'index-settings'],
  explorerDocs: (filters = {}) => ['documents', 'explorer', filters],
};

export function useDocumentSetsQuery(q = '', options = {}) {
  return useQuery({
    queryKey: DOCUMENT_ADMIN_QUERY_KEYS.documentSets(q),
    queryFn: () => documentAdminService.listDocumentSets({ q, limit: 100, offset: 0 }),
    ...options,
  });
}

export function useCreateDocumentSetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => documentAdminService.createDocumentSet(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-sets'] });
    },
  });
}

export function useUpdateDocumentSetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }) => documentAdminService.updateDocumentSet(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-sets'] });
    },
  });
}

export function useDeleteDocumentSetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => documentAdminService.deleteDocumentSet(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['document-sets'] });
    },
  });
}

export function useIndexSettingsQuery(options = {}) {
  return useQuery({
    queryKey: DOCUMENT_ADMIN_QUERY_KEYS.indexSettings,
    queryFn: () => documentAdminService.getIndexSettings(),
    refetchInterval: (query) => {
      const pending = query.state.data?.data?.telemetry?.pending_documents || 0;
      return pending > 0 ? 4000 : false;
    },
    ...options,
  });
}

export function useUpdateIndexSettingsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (config) => documentAdminService.updateIndexSettings(config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DOCUMENT_ADMIN_QUERY_KEYS.indexSettings });
    },
  });
}

export function useReindexAllDocumentsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => documentsService.reindexAll(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DOCUMENT_ADMIN_QUERY_KEYS.indexSettings });
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['connectors', 'overview'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useExplorerDocumentsListQuery(
  { knowledgeBaseId = '', visibility = 'all', q = '' } = {},
  options = {}
) {
  return useQuery({
    queryKey: DOCUMENT_ADMIN_QUERY_KEYS.explorerDocs({ knowledgeBaseId, visibility, q }),
    queryFn: () =>
      documentsService.listDocuments({
        knowledgeBaseId: knowledgeBaseId || undefined,
        visibility,
        q,
        limit: 100,
        offset: 0,
      }),
    ...options,
  });
}
