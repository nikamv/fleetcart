import { createContext, useCallback, useContext, useState } from 'react';
import { api } from './api.js';
import { setAccessToken, setKitchenId } from './token.js';

const AuthContext = createContext(null);
const STORAGE_KEY = 'FleetCart_kitchen_session';

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s?.accessToken) setAccessToken(s.accessToken);
    const kid = s?.activeKitchenId ?? s?.user?.kitchens?.[0]?.id ?? null;
    if (kid) setKitchenId(kid);
    return s;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadSession);

  const login = useCallback(async (credentials) => {
    const res = await api.post('/branch/auth/login', credentials);
    const data = res.data.data;
    const activeKitchenId = data.user.kitchens?.[0]?.id ?? null;
    const next = { ...data, activeKitchenId };
    setAccessToken(next.accessToken);
    setKitchenId(activeKitchenId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const switchKitchen = useCallback((kitchenId) => {
    setKitchenId(kitchenId);
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, activeKitchenId: kitchenId };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    setAccessToken(null);
    setKitchenId(null);
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  }, []);

  const kitchens = session?.user?.kitchens ?? [];
  const activeKitchen = kitchens.find((k) => k.id === session?.activeKitchenId) ?? kitchens[0] ?? null;

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, kitchens, activeKitchen, switchKitchen, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
