import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getCurrentAdministrator,
  loginAdministrator,
  logoutAdministrator,
  refreshAdministratorSession,
} from '../services/api/adminApi';
import { dashboardSession } from '../services/api/client';

const AuthContext = createContext(null);

function isAdministrator(user) {
  return ['admin', 'administrator'].includes(String(user?.role || '').toLowerCase());
}

export function AuthProvider({ children }) {
  const [administrator, setAdministrator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState('');

  const clearSession = useCallback(() => {
    dashboardSession.clear();
    setAdministrator(null);
    setRestoreError('');
  }, []);

  const login = useCallback(async (phoneNumber, password) => {
    const credentials = await loginAdministrator(phoneNumber, password);
    if (!isAdministrator(credentials.user)) {
      try {
        await logoutAdministrator();
      } catch {
        dashboardSession.clear();
      }
      throw new Error('This account is not authorized to access the administrator dashboard.');
    }

    const loginUser = credentials.user ?? credentials;
    const mustChangePassword = Boolean(
      loginUser?.mustChangePassword ?? credentials.mustChangePassword,
    );

    if (mustChangePassword) {
      setAdministrator({
        ...loginUser,
        mustChangePassword: true,
      });
      setRestoreError('');
      return {
        ...loginUser,
        mustChangePassword: true,
      };
    }

    try {
      const currentUser = await getCurrentAdministrator();
      if (!isAdministrator(currentUser)) {
        clearSession();
        throw new Error('This account is not authorized to access the administrator dashboard.');
      }
      setAdministrator(currentUser);
      setRestoreError('');
      return currentUser;
    } catch (error) {
      if (error?.code === 'PASSWORD_CHANGE_REQUIRED') {
        setAdministrator({
          ...loginUser,
          mustChangePassword: true,
        });
        setRestoreError('');
        return {
          ...loginUser,
          mustChangePassword: true,
        };
      }
      throw error;
    }
  }, [clearSession]);

  const refreshAdministrator = useCallback(async () => {
    try {
      const currentUser = await getCurrentAdministrator();
      if (!isAdministrator(currentUser)) {
        clearSession();
        setRestoreError('');
        const forbiddenError = new Error('This account is not authorized to access the administrator dashboard.');
        forbiddenError.code = 'FORBIDDEN';
        throw forbiddenError;
      }
      setAdministrator(currentUser);
      setRestoreError('');
      return currentUser;
    } catch (error) {
      if (error?.code === 'PASSWORD_CHANGE_REQUIRED') {
        setAdministrator((current) => ({
          ...(current || {}),
          mustChangePassword: true,
        }));
        setRestoreError('');
        return { mustChangePassword: true };
      }
      if (error?.status === 401) {
        clearSession();
        setRestoreError('');
      } else if (error?.code === 'FORBIDDEN') {
        clearSession();
        setRestoreError('');
      } else {
        setRestoreError(error?.message || 'Unable to restore the administrator session.');
      }
      throw error;
    }
  }, [clearSession]);

  const logout = useCallback(async () => {
    try {
      await logoutAdministrator();
      setAdministrator(null);
      setRestoreError('');
      return { serverLogoutSucceeded: true, localDeleted: true };
    } catch {
      // Keep the current local session usable when server revocation fails.
      return { serverLogoutSucceeded: false, localDeleted: false };
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!dashboardSession.getAccessToken()) {
        if (active) setLoading(false);
        return;
      }

      try {
        let currentUser = await getCurrentAdministrator();
        if (!isAdministrator(currentUser)) throw new Error('FORBIDDEN');
        if (active) setAdministrator(currentUser);
      } catch (error) {
        if (error?.code === 'SESSION_CHANGED') return;
        if (error?.code === 'PASSWORD_CHANGE_REQUIRED') {
          setAdministrator((current) => ({
            ...(current || {}),
            mustChangePassword: true,
          }));
          setRestoreError('');
          return;
        }
        if (error.status === 401) {
          try {
            await refreshAdministratorSession();
            const currentUser = await getCurrentAdministrator();
            if (!isAdministrator(currentUser)) throw new Error('FORBIDDEN');
            if (active) setAdministrator(currentUser);
          } catch (refreshError) {
            if (!active || refreshError?.code === 'SESSION_CHANGED') return;
            if (refreshError?.code === 'PASSWORD_CHANGE_REQUIRED') {
              setAdministrator((current) => ({
                ...(current || {}),
                mustChangePassword: true,
              }));
              setRestoreError('');
            } else if (refreshError?.status === 401 || refreshError?.status === 403) {
              clearSession();
            } else {
              setRestoreError(
                refreshError?.message || 'Unable to restore the administrator session.',
              );
            }
          }
        } else {
          if (active) {
            setRestoreError(error.message || 'Unable to restore the administrator session.');
            setLoading(false);
            return;
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const value = useMemo(() => ({
    administrator,
    loading,
    restoreError,
    isAuthenticated: Boolean(administrator),
    login,
    logout,
    refreshAdministrator,
    clearSession,
  }), [administrator, loading, restoreError, login, logout, refreshAdministrator, clearSession]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
