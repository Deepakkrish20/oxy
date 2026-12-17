import axios from 'axios';
import { ENV } from '@/utils/env';

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    // Member 4 & Member 2: attach bearer token from secure auth state when implemented.
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const apiError = error.response?.data?.error;
    const normalized = new Error(
      apiError?.message || error.message || 'An unexpected API error occurred.'
    );
    normalized.code = apiError?.code || 'NETWORK_ERROR';
    normalized.status = error.response?.status || 0;
    normalized.details = apiError?.details || null;
    normalized.requestId = error.response?.data?.request_id || null;
    return Promise.reject(normalized);
  }
);
