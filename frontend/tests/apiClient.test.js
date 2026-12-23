jest.mock('../src/services/authStorage', () => ({
  authStorage: {
    getAccessToken: jest.fn(async () => null),
    getRefreshToken: jest.fn(async () => null),
    setAccessToken: jest.fn(async () => true),
    setRefreshToken: jest.fn(async () => true),
    clearSession: jest.fn(async () => true),
    getSessionGeneration: jest.fn(() => 1),
    isSessionGeneration: jest.fn(() => true),
  },
}));

import { apiRequest } from '../src/services/apiClient';

describe('H2 API client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('sends JSON login requests and returns response data', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({
        success: true,
        data: { accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' },
      }),
    }));

    await expect(apiRequest('/auth/login', {
      method: 'POST',
      body: { phoneNumber: '+251911111111', password: 'synthetic-password' },
      skipAuth: true,
    })).resolves.toMatchObject({
      accessToken: 'synthetic-access',
      refreshToken: 'synthetic-refresh',
    });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/login'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'x-client-type': 'mobile' }),
      }),
    );
  });
});