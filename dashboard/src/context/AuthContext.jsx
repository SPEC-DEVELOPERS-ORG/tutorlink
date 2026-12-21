import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getCurrentAdministrator,
  loginAdministrator,
  logoutAdministrator,
  refreshAdministratorSession,
} from '../services/api/adminApi';
import { dashboardSession } from '../services/api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [administrator, setAdministrator] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    dashboardSession.clear();
    setAdministrator(null);
  }, []);

  const login = useCallback(async (phoneNumber, password) => {
    const credentials = await loginAdministrator(phoneNumber, password);
    if (credentials.user?.role !== 'admin') {
      try {
        await logoutAdministrator();
      } catch {
        dashboardSession.clear();
      }
      throw new Error('This account is not authorized to access the administrator dashboard.');
    }

    const currentUser = await getCurrentAdministrator();
    if (currentUser?.role !== 'admin') {
      clearSession();
      throw new Error('This account is not authorized to access the administrator dashboard.');
    }

    setAdministrator(currentUser);
    return currentUser;
  }, [clearSession]);

  const refreshAdministrator = useCallback(async () => {
    const currentUser = await getCurrentAdministrator();
    if (currentUser?.role !== 'admin') {
      clearSession();
      throw new Error('This account is not authorized to access the administrator dashboard.');
    }
    setAdministrator(currentUser);
    return currentUser;
  }, [clearSession]);

  const logout = useCallback(async () => {
    try {
      await logoutAdministrator();
    } catch {
      dashboardSession.clear();
    } finally {
      setAdministrator(null);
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
        if (currentUser?.role !== 'admin') throw new Error('FORBIDDEN');
        if (active) setAdministrator(currentUser);
      } catch (error) {
        if (error.status === 401) {
          try {
            await refreshAdministratorSession();
            const currentUser = await getCurrentAdministrator();
            if (currentUser?.role !== 'admin') throw new Error('FORBIDDEN');
            if (active) setAdministrator(currentUser);
          } catch {
            if (active) clearSession();
          }
        } else {
          if (active) clearSession();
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
    isAuthenticated: Boolean(administrator),
    login,
    logout,
    refreshAdministrator,
  }), [administrator, loading, login, logout, refreshAdministrator]);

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