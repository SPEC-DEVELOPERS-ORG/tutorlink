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
