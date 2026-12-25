import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('@partner_access_token');
      if (!token) {
        setUser(null);
        return;
      }
      const res = await api.get('/partner/me');
      setUser(res.data.data.user);
    } catch {
      await AsyncStorage.multiRemove(['@partner_access_token', '@partner_refresh_token']);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { hydrate(); }, [hydrate]);

  const setSession = useCallback(async ({ user: nextUser, tokens }) => {
    if (tokens?.accessToken) {
      await AsyncStorage.setItem('@partner_access_token', tokens.accessToken);
    }
    if (tokens?.refreshToken) {
      await AsyncStorage.setItem('@partner_refresh_token', tokens.refreshToken);
    }
    setUser(nextUser);
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/partner/auth/login', { email, password });
    await setSession(res.data.data);
  }, [setSession]);

  const register = useCallback(async (payload) => {
    const res = await api.post('/partner/auth/register', payload);
    await setSession(res.data.data);
  }, [setSession]);

  const refreshProfile = useCallback(async () => {
    const res = await api.get('/partner/me');
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove(['@partner_access_token', '@partner_refresh_token']);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refreshProfile, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
