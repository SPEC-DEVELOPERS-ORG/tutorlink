import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Spinner from '../ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_ROUTES } from '../../config/constants';

export default function ProtectedRoute() {
  const { administrator, isAuthenticated, loading, restoreError, refreshAdministrator } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Restoring administrator session..." />;
  if (!isAuthenticated && restoreError) {
    return (
      <Navigate
        to={ADMIN_ROUTES.LOGIN}
        replace
        state={{ from: location, restoreError }}
      />
    );
  }
  if (!isAuthenticated) {
    return <Navigate to={ADMIN_ROUTES.LOGIN} replace state={{ from: location }} />;
  }
  if (administrator?.mustChangePassword && location.pathname !== ADMIN_ROUTES.CHANGE_PASSWORD) {
    return <Navigate to={ADMIN_ROUTES.CHANGE_PASSWORD} replace />;
  }
  return <Outlet />;
}