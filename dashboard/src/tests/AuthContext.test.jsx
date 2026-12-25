import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext';

const mocks = vi.hoisted(() => ({
  loginAdministrator: vi.fn(),
  logoutAdministrator: vi.fn(),
  getCurrentAdministrator: vi.fn(),
  refreshAdministratorSession: vi.fn(),
  dashboardSession: {
    getAccessToken: vi.fn(),
    setAccessToken: vi.fn(),
    setCsrfToken: vi.fn(),
    clear: vi.fn(),
  },
}));

vi.mock('../services/api/adminApi', () => ({
  loginAdministrator: mocks.loginAdministrator,
  logoutAdministrator: mocks.logoutAdministrator,
  getCurrentAdministrator: mocks.getCurrentAdministrator,
  refreshAdministratorSession: mocks.refreshAdministratorSession,
}));

vi.mock('../services/api/client', () => ({ dashboardSession: mocks.dashboardSession }));

function AuthHarness() {
  const { isAuthenticated, login, logout } = useAuth();
  const [logoutResult, setLogoutResult] = React.useState('');
  return (
    <div>
      <div>{isAuthenticated ? 'Signed in' : 'Signed out'}</div>
      <button type="button" onClick={() => void login('+251911111111', 'synthetic-password')}>
        Sign in
      </button>
      <button
        type="button"
        onClick={async () => {
          const result = await logout();
          setLogoutResult(result.serverLogoutSucceeded ? 'Revoked' : 'Revocation unconfirmed');
        }}
      >
        Sign out
      </button>
      <div>{logoutResult}</div>
    </div>
  );
}

describe('administrator authentication state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.dashboardSession.getAccessToken.mockReturnValue(null);
    mocks.loginAdministrator.mockResolvedValue({
      user: { id: 'admin-1', role: 'admin', mustChangePassword: false },
    });
    mocks.getCurrentAdministrator.mockResolvedValue({ id: 'admin-1', role: 'admin' });
  });

  test('keeps the local session when server logout is unconfirmed', async () => {
    mocks.logoutAdministrator.mockRejectedValue(new Error('Network unavailable'));
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByText('Signed out')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(screen.getByText('Signed in')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(screen.getByText('Revocation unconfirmed')).toBeInTheDocument());
    expect(screen.getByText('Signed in')).toBeInTheDocument();
    expect(mocks.dashboardSession.clear).not.toHaveBeenCalled();
  });

  test('accepts the administrator role used by the backend', async () => {
    mocks.loginAdministrator.mockResolvedValue({
      user: { id: 'admin-1', role: 'administrator', mustChangePassword: false },
    });
    mocks.getCurrentAdministrator.mockResolvedValue({ id: 'admin-1', role: 'administrator' });
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen.getByText('Signed in')).toBeInTheDocument());
  });
});
