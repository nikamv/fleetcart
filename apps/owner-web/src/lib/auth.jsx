import { createContext, useContext, useState, useCallback } from 'react';
import { api } from './api.js';
import { setAccessToken } from './token.js';

const AuthContext = createContext(null);
const STORAGE_KEY = 'FleetCart_owner_session';

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s?.accessToken) setAccessToken(s.accessToken);
    return s;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);

  const login = useCallback(async (credentials) => {
    const res = await api.post('/owner/auth/login', credentials);
    const data = res.data.data;
    setAccessToken(data.accessToken);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    setSession(data);
  }, []);

  const logout = useCallback(() => {
    setAccessToken(null);
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);