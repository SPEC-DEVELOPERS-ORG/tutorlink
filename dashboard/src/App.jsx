import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from './components/layout/AdminLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { ADMIN_ROUTES } from './config/constants';
import { AuthProvider, useAuth } from './context/AuthContext';
import AdminProfilePage from './features/accounts/AdminProfilePage';
import AdminLoginPage from './features/auth/AdminLoginPage';
import ChangePasswordPage from './features/auth/ChangePasswordPage';
import DashboardOverviewPage from './features/overview/DashboardOverviewPage';
import ReportsPage from './features/reports/ReportsPage';
import ReviewModerationPage from './features/reports/ReviewModerationPage';
import SupportingDocumentsPage from './features/tutors/SupportingDocumentsPage';
import TutorProfilesPage from './features/tutors/TutorProfilesPage';
import UsersPage from './features/users/UsersPage';
import './features/admin-management.css';

function LoginRoute() {
  const { isAuthenticated, loading, administrator, restoreError, refreshAdministrator, clearSession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [retryError, setRetryError] = useState('');
  const [invalidSession, setInvalidSession] = useState(false);

  async function handleRetry() {
    setRetryError('');
    try {
      await refreshAdministrator?.();
      setInvalidSession(false);
    } catch (error) {
      const isInvalidSession =
        error?.status === 401 ||
        error?.code === 'UNAUTHORIZED' ||
        error?.code === 'INVALID_SESSION' ||
        error?.code === 'SESSION_EXPIRED' ||
        error?.code === 'FORBIDDEN';

      if (isInvalidSession) {
        clearSession?.();
        setInvalidSession(true);
        navigate(ADMIN_ROUTES.LOGIN, { replace: true, state: null });
        return;
      }

      setRetryError(error?.message || 'Unable to restore the administrator session.');
    }
  }

  if (loading) return null;
  if (isAuthenticated) {
    return (
      <Navigate
        to={
          administrator?.mustChangePassword
            ? ADMIN_ROUTES.CHANGE_PASSWORD
            : ADMIN_ROUTES.OVERVIEW
        }
        replace
      />
    );
  }
  if (invalidSession) return <AdminLoginPage />;
  if (retryError || restoreError || location.state?.restoreError) {
    return (
      <main className="login-page">
        <section className="login-card" role="alert">
          <h1>Session restoration failed</h1>
          <p className="login-subtitle">
            {retryError || restoreError || location.state?.restoreError}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleRetry()}
          >
            Retry
          </button>
        </section>
      </main>
    );
  }
  if (location.state?.logoutUnconfirmed) {
    return (
      <>
        <div className="login-alert" role="status">
          You signed out on this device. The server did not confirm session revocation.
        </div>
        <AdminLoginPage />
      </>
    );
  }
  return <AdminLoginPage />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path={ADMIN_ROUTES.LOGIN} element={<LoginRoute />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path={ADMIN_ROUTES.OVERVIEW} element={<DashboardOverviewPage />} />
              <Route path="/profile" element={<AdminProfilePage />} />
              <Route
                path={ADMIN_ROUTES.CHANGE_PASSWORD}
                element={<ChangePasswordPage />}
              />
              <Route path={ADMIN_ROUTES.USERS} element={<UsersPage />} />
              <Route path={ADMIN_ROUTES.TUTOR_PROFILES} element={<TutorProfilesPage />} />
              <Route path={ADMIN_ROUTES.DOCUMENTS} element={<SupportingDocumentsPage />} />
              <Route path={ADMIN_ROUTES.REPORTS} element={<ReportsPage />} />
              <Route path={ADMIN_ROUTES.REVIEWS} element={<ReviewModerationPage />} />
              <Route path={ADMIN_ROUTES.ACCOUNTS} element={<UsersPage />} />
              <Route path={ADMIN_ROUTES.STATISTICS} element={<DashboardOverviewPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to={ADMIN_ROUTES.OVERVIEW} replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
