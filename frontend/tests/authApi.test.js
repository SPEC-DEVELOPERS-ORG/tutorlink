jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(async () => ({ ok: true })),
}));

import { apiRequest } from '../src/services/apiClient';
import { authApi } from '../src/features/auth/services/authApi';

describe('H2 auth API contract', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('login identifies the mobile client and skips stored bearer auth', async () => {
    await authApi.login({ phoneNumber: '+251911111111', password: 'synthetic-password' });
    expect(apiRequest).toHaveBeenCalledWith('/auth/login', expect.objectContaining({
      method: 'POST',
      skipAuth: true,
      headers: { 'x-client-type': 'mobile' },
    }));
  });

  test('refresh sends the mobile refresh token in the request body', async () => {
    await authApi.refresh('synthetic-refresh-token');
    expect(apiRequest).toHaveBeenCalledWith('/auth/refresh', expect.objectContaining({
      method: 'POST',
      body: { refreshToken: 'synthetic-refresh-token' },
      skipAuth: true,
      headers: { 'x-client-type': 'mobile' },
    }));
  });

  test('registration sends only fields accepted by the account endpoint', async () => {
    await authApi.register({
      fullName: 'Test Tutor',
      phoneNumber: '+251911111111',
      password: 'synthetic-password',
      role: 'tutor',
      category: 'QualifiedTeacher',
      acknowledgments: { termsAccepted: '2026-01-01T00:00:00.000Z' },
    });
    expect(apiRequest).toHaveBeenCalledWith('/auth/register', expect.objectContaining({
      method: 'POST',
      body: {
        fullName: 'Test Tutor',
        phoneNumber: '+251911111111',
        password: 'synthetic-password',
        role: 'tutor',
      },
      skipAuth: true,
      headers: { 'x-client-type': 'mobile' },
    }));
  });

  test('logout sends the captured refresh token for mobile revocation', async () => {
    await authApi.logout('synthetic-refresh-token');
    expect(apiRequest).toHaveBeenCalledWith('/auth/logout', expect.objectContaining({
      method: 'POST',
      body: { refreshToken: 'synthetic-refresh-token' },
      skipAuth: true,
      headers: { 'x-client-type': 'mobile' },
    }));
  });
});
