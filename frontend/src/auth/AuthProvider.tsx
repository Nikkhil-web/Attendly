import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiRequest, refreshAccessToken, setAccessToken, setSessionExpiredHandler } from '../lib/api';

export type AppRole = 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';
export interface AuthUser { id: string; email: string; role: AppRole; status: string }
interface AuthMe { user: AuthUser; permissions: string[] }
interface AuthContextValue {
  user: AuthUser | null;
  permissions: string[];
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function roleHome(role: AppRole) {
  return `/${role.toLowerCase()}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setPermissions([]);
    setIsLoading(false);
  }, []);

  const refreshMe = useCallback(async () => {
    const data = await apiRequest<AuthMe>('/auth/me');
    setUser(data.user);
    setPermissions(data.permissions);
  }, []);

  useEffect(() => {
    let active = true;
    setSessionExpiredHandler(() => { if (active) clearSession(); });
    void refreshAccessToken()
      .then(() => apiRequest<AuthMe>('/auth/me'))
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setPermissions(data.permissions);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => {
      active = false;
      setSessionExpiredHandler(null);
    };
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(data.accessToken);
    try {
      await refreshMe();
      return data.user;
    } catch (error) {
      clearSession();
      throw error;
    }
  }, [clearSession, refreshMe]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(() => ({ user, permissions, isLoading, login, logout, refreshMe }), [user, permissions, isLoading, login, logout, refreshMe]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
