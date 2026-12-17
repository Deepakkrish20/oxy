import { apiClient } from '@/services/apiClient';

export async function fetchBackendHealth() {
  return apiClient.get('/health');
}
