import { apiClient } from '@/services/apiClient';

export const searchService = {
  async semanticSearch({
    query,
    knowledgeBaseIds = [],
    topK = 5,
    minScore = null,
    metadataFilters = {},
  }) {
    return apiClient.post('/search', {
      query,
      knowledge_base_ids: knowledgeBaseIds,
      top_k: topK,
      min_score: minScore,
      metadata_filters: metadataFilters,
    });
  },
};
