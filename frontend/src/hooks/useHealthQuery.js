import { useQuery } from '@tanstack/react-query';
import { fetchBackendHealth } from '@/services/healthService';

export function useHealthQuery() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: fetchBackendHealth,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
