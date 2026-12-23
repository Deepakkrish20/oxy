const configuredApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

function resolveApiBaseUrl() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    if (!isLocalHost && /^https?:\/\/(localhost|127\.0\.0\.1):8000/i.test(configuredApiBaseUrl)) {
      return '/api/v1';
    }
  }
  return configuredApiBaseUrl;
}

export const ENV = Object.freeze({
  API_BASE_URL: resolveApiBaseUrl(),
  APP_NAME: import.meta.env.VITE_APP_NAME || 'Enterprise AI Knowledge Platform',
});
