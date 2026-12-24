jest.mock('../src/services/authStorage', () => ({
  authStorage: {
    getAccessToken: jest.fn(async () => 'synthetic-tutor-token'),
    getRefreshToken: jest.fn(async () => 'synthetic-refresh-token'),
    setAccessToken: jest.fn(async () => true),
    setRefreshToken: jest.fn(async () => true),
    clearSession: jest.fn(async () => true),
    getSessionGeneration: jest.fn(() => 7),
    isSessionGeneration: jest.fn(() => true),
  },
}));

import { apiRequest, setMobileUnauthorizedHandler } from '../src/services/apiClient';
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
    expect(unauthorizedHandler).toHaveBeenCalledWith(undefined, 7);
  });

  test('sends the mobile client indicator and refreshes before retrying once', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({
        ok: false, status: 401,
        headers: { get: () => 'application/json' },
        json: async () => ({ code: 'AUTHENTICATION_REQUIRED' }),
      })
      .mockResolvedValueOnce({
        ok: true, status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ data: { accessToken: 'renewed-token' } }),
      })
      .mockResolvedValueOnce({
        ok: true, status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ data: { result: true } }),
      });
    global.fetch = fetchMock;

    await expect(apiRequest('/tutors/me')).resolves.toEqual({ result: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][1].headers['x-client-type']).toBe('mobile');
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/refresh');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refreshToken: 'synthetic-refresh-token' });
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer renewed-token');
  });

  test('renews an expired token for a request pinned to the same session', async () => {
    authStorage.getAccessToken.mockResolvedValue('expired-token');
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, headers: { get: () => 'application/json' }, json: async () => ({ code: 'AUTHENTICATION_REQUIRED' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ data: { accessToken: 'renewed-token' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ data: { result: true } }) });
    global.fetch = fetchMock;

    await expect(apiRequest('/tutors/me', { sessionAccessToken: 'expired-token', sessionGeneration: 7 }))
      .resolves.toEqual({ result: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer renewed-token');
  });
});
