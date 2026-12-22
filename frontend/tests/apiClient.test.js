jest.mock('../src/services/authStorage', () => ({
  authStorage: {
    getAccessToken: jest.fn(async () => 'synthetic-tutor-token'),
    getSessionGeneration: jest.fn(() => 7),
    isSessionGeneration: jest.fn(() => true),
  },
}));

import { apiRequest } from '../src/services/apiClient';
import { authStorage } from '../src/services/authStorage';

describe('mobile API client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('exports authenticated API request helper', () => {
    expect(apiRequest).toBeDefined();
  });

  test('calls unauthorized handling for the originating session', async () => {
    const unauthorizedHandler = jest.fn();
    const { setMobileUnauthorizedHandler } = await import('../src/services/apiClient');
    setMobileUnauthorizedHandler(unauthorizedHandler);

    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      headers: { get: () => 'application/json' },
      json: async () => ({ code: 'AUTHENTICATION_REQUIRED', message: 'Unauthorized' }),
    }));

    await expect(apiRequest('/tutors/me/documents')).rejects.toMatchObject({
      status: 401,
    });
    expect(authStorage.isSessionGeneration).toHaveBeenCalledWith(7);
  });
});