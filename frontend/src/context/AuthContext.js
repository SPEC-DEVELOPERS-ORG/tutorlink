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

  const normalizeUser = (result) => result?.user ?? result ?? null;

  const handleUnauthorized = useCallback((rejectedToken) => {
    void (async () => {
      const currentToken = await authStorage.getAccessToken();
      if (rejectedToken && currentToken && rejectedToken !== currentToken) return;
      await authStorage.clearSession();
      setUser(null);
      setMustChangePassword(false);
      setRestoreError(null);
      sessionId.current = Date.now();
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
      const refreshToken = await authStorage.getRefreshToken();
      if (!token) {
        setUser(null);
        setMustChangePassword(false);
        return;
      }
      try {
        const res = await authApi.getMe();
        const currentUser = normalizeUser(res);
        const forced = Boolean(
          res?.mustChangePassword ??
          currentUser?.mustChangePassword ??
          (await authStorage.getMustChangePassword()),
        );
        setUser(currentUser);
        setMustChangePassword(forced);
        await authStorage.setStoredUser(currentUser);
        await authStorage.setMustChangePassword(forced);
        return;
      } catch (err) {
        if (err?.code === 'PASSWORD_CHANGE_REQUIRED') {
          const storedUser = await authStorage.getStoredUser();
          const storedFlag = await authStorage.getMustChangePassword();
          setUser(storedUser);
          setMustChangePassword(true);
          await authStorage.setMustChangePassword(true);
          if (!storedUser && storedFlag) setRestoreError(err);
          return;
        }
        if (isAuthError(err) && refreshToken) {
          try {
            const session = await authApi.refresh(refreshToken);
            if (session?.accessToken) {
              await authStorage.setAccessToken(session.accessToken);
              if (session.refreshToken) {
                await authStorage.setRefreshToken(session.refreshToken);
              }
              try {
                const res = await authApi.getMe();
                const currentUser = normalizeUser(res);
                const forced = Boolean(
                  res?.mustChangePassword ??
                  currentUser?.mustChangePassword ??
                  (await authStorage.getMustChangePassword()),
                );
                setUser(currentUser);
                setMustChangePassword(forced);
                await authStorage.setStoredUser(currentUser);
                await authStorage.setMustChangePassword(forced);
                return;
              } catch (meError) {
                if (meError?.code === 'PASSWORD_CHANGE_REQUIRED') {
                  const storedUser = await authStorage.getStoredUser();
                  setUser(storedUser);
                  setMustChangePassword(true);
                  await authStorage.setMustChangePassword(true);
                  return;
                }
                throw meError;
              }
            }
          } catch (refreshError) {
            if (refreshError?.status === 401 || refreshError?.status === 403) {
              await authStorage.clearSession();
              setUser(null);
              setMustChangePassword(false);
              return;
            }
            throw refreshError;
          }
        }
        throw err;
      }
    } catch (err) {
      if (isAuthError(err)) {
        await authStorage.clearSession();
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
    if (logoutPromise.current) {
      await logoutPromise.current;
    }
    await authStorage.clearSession();
    const session = await authApi.login(payload);
    if (session.accessToken) {
      await authStorage.setAccessToken(session.accessToken);
    }
    if (session.refreshToken) {
      await authStorage.setRefreshToken(session.refreshToken);
    }
    const loggedInUser = normalizeUser(session);
    const forced = Boolean(loggedInUser?.mustChangePassword || session.mustChangePassword);
    await authStorage.setStoredUser(loggedInUser);
    await authStorage.setMustChangePassword(forced);
    setUser(loggedInUser);
    setMustChangePassword(forced);
    setRestoreError(null);
    sessionId.current = Date.now();
    return loggedInUser;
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
    await authApi.changePassword(payload);
    if (sessionId.current !== currentSessionId) {
      return;
    }
    setMustChangePassword(false);
    await authStorage.setMustChangePassword(false);
    try {
      const res = await authApi.getMe();
      const currentUser = normalizeUser(res);
      setUser(currentUser);
      await authStorage.setStoredUser(currentUser);
    } catch (err) {
      if (!isAuthError(err) && err?.code !== 'PASSWORD_CHANGE_REQUIRED') {
        setRestoreError(err);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    if (logoutPromise.current) return logoutPromise.current;

    const operation = (async () => {
      const capturedSessionId = sessionId.current;
      const capturedAccessToken = await authStorage.getAccessToken();
      const capturedRefreshToken = await authStorage.getRefreshToken();
      let serverLogoutSucceeded = false;
      try {
        await authApi.logout(capturedRefreshToken);
        serverLogoutSucceeded = true;
      } catch {
        serverLogoutSucceeded = false;
      }

      const currentAccessToken = await authStorage.getAccessToken();
      const sessionStillCurrent =
        sessionId.current === capturedSessionId &&
        (!capturedAccessToken || capturedAccessToken === currentAccessToken);
      let localDeleted = false;
      if (sessionStillCurrent) {
        localDeleted = await authStorage.clearSession();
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
