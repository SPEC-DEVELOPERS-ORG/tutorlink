import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authApi } from '../features/auth/services/authApi';
import { setMobileUnauthorizedHandler } from '../services/apiClient';
import { authStorage } from '../services/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [isRestoring, setIsRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState(null);

  const sessionId = useRef(Date.now());
  const logoutPromise = useRef(null);

  const handleUnauthorized = useCallback((rejectedToken) => {
    void (async () => {
      const currentToken = await authStorage.getAccessToken();
      if (rejectedToken && currentToken && rejectedToken !== currentToken) return;
      await authStorage.clearAccessToken();
      setUser(null);
      setMustChangePassword(false);
    })();
  }, []);

  const isAuthError = (err) => {
    return err && (err.status === 401 || err.status === 403 || err.code === 'PASSWORD_CHANGE_REQUIRED');
  };

  const refreshUser = useCallback(async () => {
    setIsRestoring(true);
    setRestoreError(null);
    try {
      const token = await authStorage.getAccessToken();
      if (!token) {
        setUser(null);
        setMustChangePassword(false);
        return;
      }
      const res = await authApi.getMe();
      setUser(res.user);
      setMustChangePassword(Boolean(res.user?.mustChangePassword));
    } catch (err) {
      if (isAuthError(err)) {
        await authStorage.clearAccessToken();
        setUser(null);
        setMustChangePassword(false);
      } else {
        setRestoreError(err);
      }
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
    await authStorage.clearAccessToken();
    const session = await authApi.login(payload);
    if (session.accessToken) {
      await authStorage.setAccessToken(session.accessToken);
    }
    setUser(session.user);
    setMustChangePassword(Boolean(session.user?.mustChangePassword || session.mustChangePassword));
    setRestoreError(null);
    sessionId.current = Date.now();
    return session.user;
  }, []);

  const register = useCallback(async (payload) => {
    const currentSessionId = sessionId.current;
    const result = await authApi.register(payload);
    if (sessionId.current !== currentSessionId) {
      return null;
    }
    setRestoreError(null);
    return result;
  }, []);

  const changePassword = useCallback(async (payload) => {
    const currentSessionId = sessionId.current;
    const currentGeneration = authStorage.getSessionGeneration();
    await authApi.changePassword(payload);
    if (
      sessionId.current !== currentSessionId ||
      !authStorage.isSessionGeneration(currentGeneration)
    ) {
      return;
    }
    setMustChangePassword(false);
    try {
      await refreshUser();
    } catch {
      // Password changed successfully; refresh failure does not re-enable the flag.
    }
  }, [refreshUser]);

  const logout = useCallback(async () => {
    if (logoutPromise.current) return logoutPromise.current;
    const capturedSessionId = sessionId.current;
    const capturedGeneration = authStorage.getSessionGeneration();
    const operation = (async () => {
      let serverLogoutSucceeded = false;
      try {
        await authApi.logout();
        serverLogoutSucceeded = true;
      } catch {
        serverLogoutSucceeded = false;
      }

      let localDeleted = false;
      if (
        sessionId.current === capturedSessionId &&
        authStorage.isSessionGeneration(capturedGeneration)
      ) {
        localDeleted = await authStorage.clearAccessToken();
        setUser(null);
        setMustChangePassword(false);
        setRestoreError(null);
        sessionId.current = Date.now();
      }

      return { serverLogoutSucceeded, localDeleted };
    })();
    logoutPromise.current = operation;
    try {
      return await operation;
    } finally {
      logoutPromise.current = null;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        mustChangePassword,
        isAuthenticated: Boolean(user),
        isRestoring,
        restoreError,
        login,
        register,
        changePassword,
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
