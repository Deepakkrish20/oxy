import { useMutation } from '@tanstack/react-query';
import { searchService } from '@/services/searchService';

export function useSemanticSearchMutation() {
  return useMutation({
    mutationFn: (payload) => searchService.semanticSearch(payload),
  });
}
