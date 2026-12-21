import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../features/auth/services/authApi';
import { setMobileUnauthorizedHandler } from '../services/apiClient';
import { authStorage } from '../services/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isRestoring, setIsRestoring] = useState(true);

  const handleUnauthorized = useCallback(() => {
    void authStorage.clearAccessToken();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    setIsRestoring(true);
    try {
      const token = await authStorage.getAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await authApi.getMe();
      setUser(res.user);
      setMustChangePassword(Boolean(res.user?.mustChangePassword));
    } catch {
      await authStorage.clearAccessToken();
      setUser(null);
    } finally {
      setIsRestoring(false);
    }
  }, []);

  useEffect(() => {
    setMobileUnauthorizedHandler(handleUnauthorized);
    void refreshUser();
    return () => setMobileUnauthorizedHandler(null);
  }, [handleUnauthorized, refreshUser]);

  const login = useCallback(async (payload) => {
    const session = await authApi.login(payload);
    if (session.accessToken) {
      await authStorage.setAccessToken(session.accessToken);
    }
    setUser(session.user);
    setMustChangePassword(Boolean(session.user?.mustChangePassword || session.mustChangePassword));
    return session.user;
  }, []);

  const register = useCallback(async (payload) => {
    const session = await authApi.register(payload);
    if (session.accessToken) {
      await authStorage.setAccessToken(session.accessToken);
    }
    setUser(session.user);
    setMustChangePassword(Boolean(session.user?.mustChangePassword || session.mustChangePassword));
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local token regardless of backend logout status
    } finally {
      await authStorage.clearAccessToken();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        mustChangePassword,
        isAuthenticated: Boolean(user),
        isRestoring,
        login,
        register,
        logout,
        refreshUser,
        updateLocalUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
