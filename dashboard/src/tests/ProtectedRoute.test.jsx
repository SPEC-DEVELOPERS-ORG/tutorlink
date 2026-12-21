import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import ProtectedRoute from '../components/layout/ProtectedRoute';

const authState = vi.hoisted(() => ({ value: null }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authState.value,
}));

describe('ProtectedRoute', () => {
  test('restores loading state while session is checked', () => {
    authState.value = { administrator: null, isAuthenticated: false, loading: true };
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<div>Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  test('redirects unauthenticated administrators to login', () => {
    authState.value = { administrator: null, isAuthenticated: false, loading: false };
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<div>Dashboard</div>} />
          </Route>
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });
});