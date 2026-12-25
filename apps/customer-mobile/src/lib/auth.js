import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setAccessToken, setOnUnauthorized } from './api';

const AuthContext = createContext(null);
const KEY = 'FleetCart_customer_session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    setAccessToken(null);
    await AsyncStorage.removeItem(KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => { logout(); });
    return () => setOnUnauthorized(null);
  }, [logout]);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 2000);
    AsyncStorage.getItem(KEY)
      .then(async (raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.accessToken) {
          setAccessToken(parsed.accessToken);
          setUser(parsed.user ?? null);
          try {
            const res = await api.get('/customer/me');
            if (res.data?.data?.user) {
              setUser(res.data.data.user);
            }
          } catch (err) {
            if (err?.response?.status === 401) {
              await logout();
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        setLoading(false);
      });
  }, [logout]);

  const persist = async (data) => {
    setAccessToken(data.accessToken);
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
    setUser(data.user);
  };

  const login = useCallback(async (credentials) => {
    const res = await api.post('/customer/auth/login', credentials);
    await persist(res.data.data);
  }, []);

  const sendOtp = useCallback(async (email, purpose = 'login') => {
    const res = await api.post('/customer/auth/send-otp', { email, purpose });
    return res.data.data;
  }, []);

  const loginWithOtp = useCallback(async ({ email, otp }) => {
    const res = await api.post('/customer/auth/login-otp', { email, otp });
    await persist(res.data.data);
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.post('/customer/auth/register', payload);
    await persist(res.data.data);
  }, []);

  const registerWithOtp = useCallback(async (payload) => {
    const res = await api.post('/customer/auth/register-otp', payload);
    await persist(res.data.data);
  }, []);

  const updateUser = useCallback(async (nextUser) => {
    setUser(nextUser);
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      await AsyncStorage.setItem(KEY, JSON.stringify({ ...parsed, user: nextUser }));
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, sendOtp, loginWithOtp, register, registerWithOtp, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
