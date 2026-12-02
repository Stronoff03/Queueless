import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { clearTokens, getAccessToken, mobileApi, saveTokens } from '@/lib/api';

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'CUSTOMER' | 'BUSINESS_OWNER' | 'ADMIN';
}

interface AuthContextValue {
  user: MobileUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<MobileUser>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  login: async () => {
    throw new Error('AuthProvider missing');
  },
  logout: async () => {},
  reload: async () => {},
});

export function MobileAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const token = await getAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await mobileApi.get<{ user: MobileUser }>('/api/auth/me');
      setUser(res.user);
    } catch {
      await clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const login = async (email: string, password: string) => {
    const res = await mobileApi.post<{ user: MobileUser; accessToken: string; refreshToken: string }>(
      '/api/auth/login',
      { email, password },
      { skipAuth: true },
    );
    await saveTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await mobileApi.post('/api/auth/logout', {});
    } catch {
      // Ignore offline errors
    }
    await clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, reload }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useMobileAuth() {
  return useContext(AuthContext);
}
