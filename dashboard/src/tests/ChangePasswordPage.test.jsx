import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import ChangePasswordPage from '../features/auth/ChangePasswordPage';

const mocks = vi.hoisted(() => ({
  changePassword: vi.fn(),
  refreshAdministrator: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ refreshAdministrator: mocks.refreshAdministrator }),
}));

vi.mock('../services/api/adminApi', () => ({
  changeAdministratorPassword: mocks.changePassword,
}));

describe('ChangePasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.changePassword.mockResolvedValue({});
    mocks.refreshAdministrator.mockResolvedValue({ role: 'admin' });
  });

  test('accepts 128 Unicode code points', async () => {
    render(
      <MemoryRouter initialEntries={['/change-password']}>
        <Routes>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/" element={<div>Overview</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const password = '😀'.repeat(128);
    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'old-password' },
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: password },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: password },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    await waitFor(() => {
      expect(mocks.changePassword).toHaveBeenCalledWith('old-password', password);
    });
  });

  test('confirms a changed password and retries profile refresh without resubmitting', async () => {
    mocks.refreshAdministrator
      .mockRejectedValueOnce(new Error('Profile refresh failed.'))
      .mockResolvedValueOnce({ role: 'admin' });

    render(
      <MemoryRouter initialEntries={['/change-password']}>
        <Routes>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/" element={<div>Overview</div>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'old-password' },
    });
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'new-password' },
    });
    fireEvent.change(screen.getByLabelText('Confirm new password'), {
      target: { value: 'new-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

    await waitFor(() => expect(screen.getByText('Password changed successfully.')).toBeInTheDocument());
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(screen.getByLabelText('New password')).toHaveValue('');
    expect(screen.getByLabelText('Confirm new password')).toHaveValue('');
    expect(mocks.changePassword).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Retry profile refresh' }));

    await waitFor(() => expect(screen.getByText('Overview')).toBeInTheDocument());
    expect(mocks.changePassword).toHaveBeenCalledTimes(1);
    expect(mocks.refreshAdministrator).toHaveBeenCalledTimes(2);
  });
});
