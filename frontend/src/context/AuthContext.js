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
  const [sessionNotice, setSessionNotice] = useState('');
  const [canRetryLogout, setCanRetryLogout] = useState(false);
  const [canRetryLocalCleanup, setCanRetryLocalCleanup] = useState(false);
  const [passwordChangeComplete, setPasswordChangeComplete] = useState(false);
  const [pendingTutorCategory, setPendingTutorCategory] = useState('');

  const sessionId = useRef(Date.now());
  const logoutPromise = useRef(null);
  const userRef = useRef(user);
  const pendingLogoutToken = useRef(null);
  const pendingTutorPhone = useRef('');
  userRef.current = user;

  const handleUnauthorized = useCallback((code, rejectedGeneration) => {
    void (async () => {
      if (!authStorage.isSessionGeneration(rejectedGeneration)) return;
      if (code === 'PASSWORD_CHANGE_REQUIRED') {
        setMustChangePassword(true);
        return;
      }
      if (!authStorage.isSessionGeneration(rejectedGeneration)) return;
      sessionId.current += 1;
      await authStorage.clearSession();
      setUser(null);
      setMustChangePassword(false);
    })();
  }, []);

  const refreshUser = useCallback(async () => {
    const refreshGeneration = sessionId.current;
    if (!userRef.current) setIsRestoring(true);
    setRestoreError(null);
    try {
      const storedPendingLogout = await authStorage.getPendingLogoutToken();
      if (storedPendingLogout) {
        pendingLogoutToken.current = storedPendingLogout;
        try {
          await authApi.logout(storedPendingLogout);
          await authStorage.setPendingLogoutToken(null);
          pendingLogoutToken.current = null;
        } catch {
          if (sessionId.current === refreshGeneration) {
            setSessionNotice('A previous server sign out still needs confirmation. Retry it before restoring a saved session.');
            setCanRetryLogout(true);
            setUser(null);
            setMustChangePassword(false);
          }
          return;
        }
        if (sessionId.current !== refreshGeneration) return;
      }
      const refreshToken = await authStorage.getRefreshToken();
      if (!refreshToken) {
        if (sessionId.current === refreshGeneration) {
          setUser(null);
          setMustChangePassword(false);
        }
        return;
      }
      const refreshed = await authApi.refresh(refreshToken);
      if (sessionId.current !== refreshGeneration) return;
      if (!refreshed?.accessToken) throw new Error('Session refresh did not return an access token.');
      await authStorage.setAccessToken(refreshed.accessToken);
      if (refreshed.refreshToken) await authStorage.setRefreshToken(refreshed.refreshToken);
      if (refreshed.mustChangePassword) {
        setUser((current) => current || refreshed.user || { role: 'unknown' });
        setMustChangePassword(true);
        return;
      }
      const res = await authApi.getMe();
      if (sessionId.current !== refreshGeneration) return;
      const restoredUser = res?.user ?? res;
      setUser(restoredUser);
      setMustChangePassword(Boolean(restoredUser?.mustChangePassword));
    } catch (err) {
      if (sessionId.current !== refreshGeneration) return;
      if (err?.code === 'PASSWORD_CHANGE_REQUIRED') {
        setUser((current) => current || { role: 'unknown' });
        setMustChangePassword(true);
      } else if (err?.status === 401 || err?.status === 403 || err?.code === 'INVALID_REFRESH_TOKEN') {
        await authStorage.clearSession();
        setUser(null);
        setMustChangePassword(false);
      } else {
        setRestoreError(err);
      }
    } finally {
      if (sessionId.current === refreshGeneration && !userRef.current) setIsRestoring(false);
    }
  }, []);

  useEffect(() => {
    setMobileUnauthorizedHandler(handleUnauthorized);
    void refreshUser();
    return () => setMobileUnauthorizedHandler(null);
  }, [handleUnauthorized, refreshUser]);

  const login = useCallback(async (payload) => {
    const operationId = ++sessionId.current;
    await authStorage.clearSession();
    if (sessionId.current !== operationId) return null;
    const session = await authApi.login(payload);
    if (sessionId.current !== operationId) return null;
    if (!session.accessToken || !session.refreshToken) {
      if (sessionId.current === operationId) await authStorage.clearSession();
      throw new Error('The sign-in response did not include the required mobile session tokens.');
    }
    await authStorage.setAccessToken(session.accessToken);
    const refreshStored = await authStorage.setRefreshToken(session.refreshToken);
    if (!refreshStored) {
      if (sessionId.current === operationId) await authStorage.clearSession();
      throw new Error('Secure session storage is unavailable. Please try again.');
    }
    if (sessionId.current !== operationId) return null;
    setSessionNotice(pendingLogoutToken.current ? 'A previous server sign out still needs confirmation.' : '');
    setCanRetryLogout(Boolean(pendingLogoutToken.current));
    setCanRetryLocalCleanup(false);
    if (session.user?.role !== 'tutor' || pendingTutorPhone.current !== payload.phoneNumber) {
      setPendingTutorCategory('');
      pendingTutorPhone.current = '';
    }
    setUser(session.user);
    setMustChangePassword(Boolean(session.user?.mustChangePassword || session.mustChangePassword));
    setRestoreError(null);
    sessionId.current += 1;
    return session.user;
  }, []);

  const register = useCallback(async (payload) => {
    const currentSessionId = ++sessionId.current;
    const { category } = payload;
    const accountPayload = {
      fullName: payload.fullName,
      phoneNumber: payload.phoneNumber,
      password: payload.password,
      role: payload.role,
    };
    setPendingTutorCategory('');
    pendingTutorPhone.current = '';
    await authStorage.clearSession();
    if (sessionId.current !== currentSessionId) return null;
    const result = await authApi.register(accountPayload);
    if (sessionId.current !== currentSessionId) {
      return null;
    }
    if (accountPayload.role === 'tutor') {
      setPendingTutorCategory(category || '');
      pendingTutorPhone.current = accountPayload.phoneNumber || '';
    }
    setRestoreError(null);
    return result;
  }, []);

  const changePassword = useCallback(async (payload) => {
    const currentSessionId = sessionId.current;
    const currentGeneration = authStorage.getSessionGeneration();
    const forcedChange = mustChangePassword;
    await authApi.changePassword(payload);
    if (
      sessionId.current !== currentSessionId ||
      !authStorage.isSessionGeneration(currentGeneration)
    ) {
      return;
    }
    setMustChangePassword(false);
    if (forcedChange) setPasswordChangeComplete(true);
    await refreshUser();
  }, [mustChangePassword, refreshUser]);

  const logout = useCallback(async () => {
    if (logoutPromise.current) return logoutPromise.current;
    const capturedSessionId = ++sessionId.current;
    const capturedGeneration = authStorage.getSessionGeneration();
    const operation = (async () => {
      let serverLogoutSucceeded = false;
      pendingLogoutToken.current = await authStorage.getRefreshToken();
      try {
        await authApi.logout(pendingLogoutToken.current);
        serverLogoutSucceeded = true;
        await authStorage.setPendingLogoutToken(null);
        pendingLogoutToken.current = null;
      } catch {
        serverLogoutSucceeded = false;
        if (pendingLogoutToken.current) await authStorage.setPendingLogoutToken(pendingLogoutToken.current);
      }

      let localDeleted = false;
      if (
        sessionId.current === capturedSessionId &&
        authStorage.isSessionGeneration(capturedGeneration)
      ) {
        localDeleted = await authStorage.clearSession();
        setUser(null);
        setMustChangePassword(false);
        setRestoreError(null);
        sessionId.current += 1;
      }

      setPasswordChangeComplete(false);
      if (sessionId.current === capturedSessionId || sessionId.current === capturedSessionId + 1) {
        setSessionNotice(!localDeleted
          ? 'Signed out, but secure token cleanup could not be confirmed. Sign in again to replace the local session.'
          : !serverLogoutSucceeded
            ? 'Signed out on this device, but server revocation was not confirmed.'
            : '');
        setCanRetryLogout(!serverLogoutSucceeded && Boolean(pendingLogoutToken.current));
        setCanRetryLocalCleanup(!localDeleted);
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

  const retryServerLogout = useCallback(async () => {
    const token = pendingLogoutToken.current || await authStorage.getPendingLogoutToken();
    if (!token) return false;
    const retrySessionId = sessionId.current;
    const retryGeneration = authStorage.getSessionGeneration();
    try {
      await authApi.logout(token);
      await authStorage.setPendingLogoutToken(null);
      if (pendingLogoutToken.current === token) pendingLogoutToken.current = null;
      if (sessionId.current !== retrySessionId || !authStorage.isSessionGeneration(retryGeneration) || userRef.current) {
        setCanRetryLogout(Boolean(await authStorage.getPendingLogoutToken()));
        return true;
      }
      setCanRetryLogout(false);
      const localDeleted = await authStorage.clearSession();
      setCanRetryLocalCleanup(!localDeleted);
      setSessionNotice(localDeleted ? '' : 'Server sign out succeeded, but secure local cleanup still needs another try.');
      return true;
    } catch {
      return false;
    }
  }, []);

  const retryLocalCleanup = useCallback(async () => {
    const cleanupSessionId = sessionId.current;
    const cleanupGeneration = authStorage.getSessionGeneration();
    if (userRef.current) return false;
    const cleared = await authStorage.clearSession();
    if (sessionId.current !== cleanupSessionId || !authStorage.isSessionGeneration(cleanupGeneration) || userRef.current) return false;
    setCanRetryLocalCleanup(!cleared);
    if (cleared && !pendingLogoutToken.current) setSessionNotice('');
    return cleared;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        mustChangePassword,
        isAuthenticated: Boolean(user),
        isRestoring,
        restoreError,
        sessionNotice,
        canRetryLogout,
        canRetryLocalCleanup,
        passwordChangeComplete,
        acknowledgePasswordChange: () => setPasswordChangeComplete(false),
        pendingTutorCategory,
        clearPendingTutorCategory: () => setPendingTutorCategory(''),
        login,
        register,
        changePassword,
        logout,
        retryServerLogout,
        retryLocalCleanup,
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
