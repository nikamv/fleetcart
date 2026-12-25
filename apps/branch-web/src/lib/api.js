import { createApiClient } from '@fleetcart/api-client';
import { getAccessToken, getKitchenId, setAccessToken, setKitchenId } from './token.js';

export const api = createApiClient({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1',
  getAccessToken,
});

api.interceptors.request.use((config) => {
  const kid = getKitchenId();
  if (kid) config.headers['x-branch-id'] = kid;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin) {
      setAccessToken(null);
      setKitchenId(null);
      localStorage.removeItem('FleetCart_kitchen_session');
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);
