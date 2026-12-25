import axios from 'axios';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

function resolveBaseUrl() {
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoGo?.debuggerHost;
  const host = typeof hostUri === 'string' ? hostUri.split(':')[0] : '';
  if (host && !host.includes('exp.direct') && !host.includes('ngrok')) {
    return `http://${host}:4000/api/v1`;
  }
  return process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
}

export const api = axios.create({
  baseURL: resolveBaseUrl(),
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('@partner_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    err.userMessage = err.response?.data?.error?.message || err.message || 'Network error';
    return Promise.reject(err);
  },
);
