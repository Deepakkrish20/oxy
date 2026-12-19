import { apiClient } from '@/services/apiClient';

export const searchService = {
  async semanticSearch({
    query,
    knowledgeBaseIds = [],
    topK = 15,
    minScore = null,
    metadataFilters = {},
    sourceTypes = [],
    timeRange = 'all',
    expandQuery = false,
    mode = 'hybrid',
    useReranker = true,
  }) {
    return apiClient.post('/search', {
      query,
      knowledge_base_ids: knowledgeBaseIds,
      top_k: topK,
      min_score: minScore,
      metadata_filters: metadataFilters,
      source_types: sourceTypes,
      time_range: timeRange,
      expand_query: expandQuery,
      mode,
      use_reranker: useReranker,
    });
  },
};
