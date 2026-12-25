import axios from 'axios';

/**
 * Create a configured Axios instance for the FleetCart API.
 * @param {{ baseURL: string, getAccessToken?: () => string | null }} options
 */
export function createApiClient({ baseURL, getAccessToken }) {
  const client = axios.create({ baseURL, timeout: 15000 });

  client.interceptors.request.use((config) => {
    const token = getAccessToken?.();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  client.interceptors.response.use(
    (res) => res,
    (error) => {
      const apiError = error.response?.data?.error;
      const details = Array.isArray(apiError?.details)
        ? ': ' + apiError.details.slice(0, 3).map((d) => (d.path ? d.path + ' - ' + d.message : d.message)).join('; ')
        : '';
      error.userMessage = apiError ? apiError.message + details : error.message ?? 'Unexpected error';
      return Promise.reject(error);
    },
  );

  return client;
}

/** @param {import('axios').AxiosInstance} client */
export const getHealth = (client) => client.get('/health').then((r) => r.data);
