import axios from 'axios';
import Constants from 'expo-constants';

let accessToken = null;
let onUnauthorized = null;
export const setAccessToken = (t) => { accessToken = t; };
export const setOnUnauthorized = (fn) => { onUnauthorized = fn; };

function resolveBaseUrl() {
  // Automatically match the PC's current Wi-Fi IP from Expo Go so switching Wi-Fi never breaks the API URL
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoGo?.debuggerHost;
  const host = typeof hostUri === 'string' ? hostUri.split(':')[0] : '';
  if (host && !host.includes('exp.direct') && !host.includes('ngrok')) {
    return `http://${host}:4000/api/v1`;
  }
  return process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';
}

export const api = axios.create({
  baseURL: resolveBaseUrl(),
  timeout: 60000,
});

/** Rewrite localhost/relative /uploads/... URLs to the active API origin so images load on physical devices. */
export function resolveMediaUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const apiOrigin = (api.defaults.baseURL || '').replace(/\/api\/v1\/?$/, '');
  if (trimmed.startsWith('/uploads/')) return `${apiOrigin}${trimmed}`;
  const m = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.+)$/i.exec(trimmed);
  if (m) return `${apiOrigin}${m[1]}`;
  return trimmed;
}

export function logMobileEvent(level, event, details = {}, screen = '') {
  api.post('/customer/debug-log', { level, event, screen, details }).catch(() => {});
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const apiErr = error.response?.data?.error;
    const details = Array.isArray(apiErr?.details)
      ? ': ' + apiErr.details.slice(0, 2).map((d) => d.message).join('; ')
      : '';
    error.userMessage = apiErr ? apiErr.message + details : error.message ?? 'Network error';
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/')) {
      onUnauthorized?.();
    }
    if (!error.config?.url?.includes('/debug-log')) {
      logMobileEvent('ERROR', 'API_ERROR', {
        url: error.config?.url,
        method: error.config?.method,
        status: error.response?.status ?? null,
        message: error.userMessage,
      });
    }
    return Promise.reject(error);
  },
);
