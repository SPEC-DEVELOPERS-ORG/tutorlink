import { apiRequest, setMobileUnauthorizedHandler } from '../src/services/apiClient';
import { authStorage } from '../src/services/authStorage';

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

function response({ ok, status, body, contentType = 'application/json' }) {
  return {
    ok,
    status,
    headers: { get: () => contentType },
    text: async () => typeof body === 'string' ? body : JSON.stringify(body),
  };
}

describe('mobile API client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setMobileUnauthorizedHandler(null);
  });

  test('exports authenticated request and unauthorized handler', () => {
    expect(apiRequest).toBeDefined();
    expect(setMobileUnauthorizedHandler).toBeDefined();
  });

  test('sends JSON login requests without reading a stored access token', async () => {
    global.fetch = jest.fn(async () => response({
      ok: true,
      status: 200,
      body: { success: true, data: { accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' } },
    }));

    await expect(apiRequest('/auth/login', {
      method: 'POST',
      body: { phoneNumber: '+251911111111', password: 'synthetic-password' },
      skipAuth: true,
    })).resolves.toMatchObject({ accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/login'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'x-client-type': 'mobile' }),
      }),
    );
    expect(authStorage.getAccessToken).not.toHaveBeenCalled();
  });

  test('calls unauthorized handling for the originating session', async () => {
    const unauthorizedHandler = jest.fn();
    setMobileUnauthorizedHandler(unauthorizedHandler);
    global.fetch = jest.fn(async () => response({
      ok: false,
      status: 401,
      body: { code: 'AUTHENTICATION_REQUIRED', message: 'Unauthorized' },
    }));

    await expect(apiRequest('/tutors/me/documents')).rejects.toMatchObject({ status: 401 });
    expect(authStorage.isSessionGeneration).toHaveBeenCalledWith(7);
    expect(unauthorizedHandler).toHaveBeenCalledWith(undefined, 7);
  });

  test('refreshes an expired token and retries the request once', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce(response({ ok: false, status: 401, body: { code: 'AUTHENTICATION_REQUIRED' } }))
      .mockResolvedValueOnce(response({ ok: true, status: 200, body: { data: { accessToken: 'renewed-token' } } }))
      .mockResolvedValueOnce(response({ ok: true, status: 200, body: { data: { result: true } } }));
    global.fetch = fetchMock;

    await expect(apiRequest('/tutors/me')).resolves.toEqual({ result: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][1].headers['x-client-type']).toBe('mobile');
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/refresh');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refreshToken: 'synthetic-refresh-token' });
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer renewed-token');
  });

  test('uses a renewed token for a request pinned to the same session', async () => {
    authStorage.getAccessToken.mockResolvedValue('expired-token');
    const fetchMock = jest.fn()
      .mockResolvedValueOnce(response({ ok: false, status: 401, body: { code: 'AUTHENTICATION_REQUIRED' } }))
      .mockResolvedValueOnce(response({ ok: true, status: 200, body: { data: { accessToken: 'renewed-token' } } }))
      .mockResolvedValueOnce(response({ ok: true, status: 200, body: { data: { result: true } } }));
    global.fetch = fetchMock;

    await expect(apiRequest('/tutors/me', { sessionAccessToken: 'expired-token', sessionGeneration: 7 }))
      .resolves.toEqual({ result: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer renewed-token');
  });

  test('preserves the response envelope for search pagination metadata', async () => {
    const envelope = { data: [{ id: 'tutor-1' }], pagination: { page: 1, totalPages: 2 } };
    global.fetch = jest.fn(async () => response({ ok: true, status: 200, body: envelope }));

    await expect(apiRequest('/tutors', { preserveResponse: true })).resolves.toEqual(envelope);
  });

  test('rejects malformed JSON on successful responses', async () => {
    global.fetch = jest.fn(async () => response({ ok: true, status: 200, body: '{bad json' }));

    await expect(apiRequest('/tutors')).rejects.toMatchObject({
      status: 200,
      code: 'INVALID_JSON_RESPONSE',
    });
  });

  test('rejects unexpected successful response formats and preserves non-2xx status', async () => {
    global.fetch = jest.fn(async () => response({
      ok: true,
      status: 200,
      body: '<html>not the API</html>',
      contentType: 'text/html',
    }));
    await expect(apiRequest('/tutors')).rejects.toMatchObject({ code: 'INVALID_JSON_RESPONSE' });

    global.fetch = jest.fn(async () => response({
      ok: false,
      status: 404,
      body: '<html>missing</html>',
      contentType: 'text/html',
    }));
    await expect(apiRequest('/tutors')).rejects.toMatchObject({ status: 404, code: 'ENDPOINT_UNAVAILABLE' });
  });

  test('allows an empty successful response body', async () => {
    global.fetch = jest.fn(async () => response({ ok: true, status: 204, body: '' }));

    await expect(apiRequest('/auth/logout', { method: 'POST' })).resolves.toBeNull();
  });
});
