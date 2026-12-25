import { createApiClient } from '@fleetcart/api-client';
import { getAccessToken, setAccessToken } from './token.js';

export const api = createApiClient({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1',
  getAccessToken,
});

// Expired/invalid session: clear it and return to the login page.
api.interceptors.response.use(
  (r) => r,
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin) {
      setAccessToken(null);
      localStorage.removeItem('FleetCart_owner_session');
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);