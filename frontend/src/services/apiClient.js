import axios from 'axios';
import { ENV } from '@/utils/env';

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';

export function getAuthHeaders() {
  if (typeof window === 'undefined') {
    return {};
  }
  const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function saveAuthTokens(accessToken, refreshToken) {
  if (typeof window === 'undefined') return;
  try {
    if (accessToken) window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // Ignore storage write errors in restricted contexts.
  }
}

export function clearAuthTokens() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function hasStoredAccessToken() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.localStorage.getItem(ACCESS_TOKEN_KEY));
}

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise = null;

apiClient.interceptors.request.use(
  (config) => {
    const authHeaders = getAuthHeaders();
    if (authHeaders.Authorization && !config.headers?.Authorization) {
      config.headers = {
        ...config.headers,
        ...authHeaders,
      };
    }

    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status || 0;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !String(originalRequest.url || '').includes('/auth/refresh') &&
      typeof window !== 'undefined'
    ) {
      const refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
      if (refreshToken) {
        originalRequest._retry = true;
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${ENV.API_BASE_URL}/auth/refresh`, {
                refresh_token: refreshToken,
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const refreshed = await refreshPromise;
          const tokenData = refreshed?.data?.data;
          if (tokenData?.access_token) {
            saveAuthTokens(tokenData.access_token, tokenData.refresh_token);
            originalRequest.headers = {
              ...originalRequest.headers,
              Authorization: `Bearer ${tokenData.access_token}`,
            };
            return apiClient(originalRequest);
          }
        } catch {
          clearAuthTokens();
        }
      }
    }

    const apiError = error.response?.data?.error;
    const normalized = new Error(
      apiError?.message || error.message || 'An unexpected API error occurred.'
    );
    normalized.code = apiError?.code || 'NETWORK_ERROR';
    normalized.status = status;
    normalized.details = apiError?.details || null;
    normalized.requestId = error.response?.data?.request_id || null;
    return Promise.reject(normalized);
  }
);
