import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documentsService } from '@/services/documentsService';
import { KNOWLEDGE_BASE_QUERY_KEYS } from '@/hooks/useKnowledgeBaseQueries';

export const DOCUMENT_QUERY_KEYS = {
  list: (knowledgeBaseId = 'all') => ['documents', 'list', knowledgeBaseId || 'all'],
  detail: (documentId) => ['documents', 'detail', documentId],
  chunks: (documentId) => ['documents', 'chunks', documentId],
};

export function useDocumentsQuery({ knowledgeBaseId } = {}, options = {}) {
  return useQuery({
    queryKey: DOCUMENT_QUERY_KEYS.list(knowledgeBaseId),
    queryFn: () => documentsService.listDocuments({ knowledgeBaseId, limit: 100, offset: 0 }),
    refetchInterval: (query) => {
      const items = query.state.data?.data?.items || [];
      const hasInFlight = items.some(
        (doc) => doc.status === 'pending' || doc.status === 'processing'
      );
      return hasInFlight ? 3000 : false;
    },
    ...options,
  });
}

export function useDocumentChunksQuery(documentId, options = {}) {
  return useQuery({
    queryKey: DOCUMENT_QUERY_KEYS.chunks(documentId),
    queryFn: () => documentsService.listDocumentChunks(documentId, { limit: 50, offset: 0 }),
    enabled: Boolean(documentId),
    ...options,
  });
}

export function useUploadDocumentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => documentsService.uploadDocument(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useUploadBatchMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => documentsService.uploadBatch(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useUpdateDocumentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ documentId, payload }) => documentsService.updateDocument(documentId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}

export function useReindexDocumentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (documentId) => documentsService.reindexDocument(documentId),
    onSuccess: (_, documentId) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: DOCUMENT_QUERY_KEYS.chunks(documentId) });
    },
  });
}

export function useDeleteDocumentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (documentId) => documentsService.deleteDocument(documentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: KNOWLEDGE_BASE_QUERY_KEYS.all });
    },
  });
}
