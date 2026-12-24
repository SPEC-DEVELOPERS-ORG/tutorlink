import { beforeEach, describe, expect, test, vi } from 'vitest';
import { apiRequest, dashboardSession } from '../services/api/client';

describe('dashboard API client', () => {
  beforeEach(() => {
    dashboardSession.clear();
    vi.restoreAllMocks();
  });

  test('uses dashboard client headers and bearer authentication', async () => {
    dashboardSession.setAccessToken('synthetic-access-token');
    dashboardSession.setCsrfToken('synthetic-csrf-token');

    vi.stubGlobal('fetch', vi.fn(async (_url, options) => ({
      ok: true,
      text: async () => JSON.stringify({ success: true, data: { id: 'admin-1' } }),
      status: 200,
      headers: new Headers(options.headers),
    })));

    await expect(apiRequest('/auth/me')).resolves.toMatchObject({
      data: { id: 'admin-1' },
    });

    const [, options] = vi.mocked(fetch).mock.calls[0];
    expect(options.credentials).toBe('include');
    expect(options.headers.Authorization).toBe('Bearer synthetic-access-token');
    expect(options.headers['x-client-type']).toBe('dashboard');
    expect(options.headers['x-csrf-token']).toBe('synthetic-csrf-token');
  });

  test('returns a machine-readable network error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('offline');
    }));

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  test('refreshes an expired session and retries the original request once', async () => {
    dashboardSession.setAccessToken('expired-access-token');
    dashboardSession.setCsrfToken('expired-csrf-token');

    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
      if (url.endsWith('/auth/refresh')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            success: true,
            data: {
              accessToken: 'renewed-access-token',
              csrfToken: 'renewed-csrf-token',
            },
          }),
          headers: new Headers(options.headers),
        };
      }
      if (fetch.mock.calls.length === 1) {
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({
            success: false,
            code: 'AUTHENTICATION_REQUIRED',
            message: 'Your session has expired.',
          }),
          headers: new Headers(options.headers),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ success: true, data: { id: 'admin-1' } }),
        headers: new Headers(options.headers),
      };
    }));

    await expect(apiRequest('/auth/me')).resolves.toMatchObject({
      data: { id: 'admin-1' },
    });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test('does not retry invalid-current-password responses', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({
        success: false,
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'The current password is incorrect.',
      }),
      headers: new Headers(),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/users/me/password', {
      method: 'PATCH',
      body: '{}',
    })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CURRENT_PASSWORD',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('coordinates concurrent expired-session responses through one refresh', async () => {
    dashboardSession.setAccessToken('expired-access-token');
    dashboardSession.setCsrfToken('current-csrf-token');

    let resolveRefresh;
    const refreshResponse = new Promise((resolve) => { resolveRefresh = resolve; });
    const fetchMock = vi.fn(async (url, options) => {
      if (url.endsWith('/auth/refresh')) {
        return refreshResponse;
      }
      if (options.headers.Authorization === 'Bearer expired-access-token') {
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ code: 'AUTHENTICATION_REQUIRED' }),
          headers: new Headers(),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: { ok: true } }),
        headers: new Headers(),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    const requests = [apiRequest('/auth/me'), apiRequest('/admin/statistics')];
    await vi.waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1));
    const refreshCall = fetchMock.mock.calls.find(([url]) => url.endsWith('/auth/refresh'));
    expect(refreshCall[1].headers['x-csrf-token']).toBe('current-csrf-token');
    resolveRefresh({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        data: { accessToken: 'renewed-access-token', csrfToken: 'renewed-csrf-token' },
      }),
      headers: new Headers(),
    });

    await expect(Promise.all(requests)).resolves.toHaveLength(2);
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  test('reuses renewal credentials for delayed responses from the same token pair', async () => {
    dashboardSession.setAccessToken('expired-access-token');
    dashboardSession.setCsrfToken('expired-csrf-token');
    let resolveDelayedResponse;
    const delayedResponse = new Promise((resolve) => { resolveDelayedResponse = resolve; });
    const fetchMock = vi.fn(async (url, options) => {
      if (url.endsWith('/auth/refresh')) return {
        ok: true, status: 200,
        text: async () => JSON.stringify({ data: { accessToken: 'renewed-access-token', csrfToken: 'renewed-csrf-token' } }),
        headers: new Headers(),
      };
      if (url.endsWith('/slow') && options.headers.Authorization === 'Bearer expired-access-token') return delayedResponse;
      if (options.headers.Authorization === 'Bearer expired-access-token') return {
        ok: false, status: 401, text: async () => JSON.stringify({ code: 'AUTHENTICATION_REQUIRED' }), headers: new Headers(),
      };
      return { ok: true, status: 200, text: async () => JSON.stringify({ data: { ok: true } }), headers: new Headers() };
    });
    vi.stubGlobal('fetch', fetchMock);

    const slowRequest = apiRequest('/slow');
    await expect(apiRequest('/fast')).resolves.toMatchObject({ data: { ok: true } });
    resolveDelayedResponse({
      ok: false, status: 401, text: async () => JSON.stringify({ code: 'AUTHENTICATION_REQUIRED' }), headers: new Headers(),
    });
    await expect(slowRequest).resolves.toMatchObject({ data: { ok: true } });
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  test('preserves terminal authentication errors from session renewal', async () => {
    dashboardSession.setAccessToken('expired-access-token');
    dashboardSession.setCsrfToken('expired-csrf-token');
    const fetchMock = vi.fn(async (url) => url.endsWith('/auth/refresh') ? ({
      ok: false, status: 401,
      text: async () => JSON.stringify({ code: 'INVALID_REFRESH_TOKEN', message: 'Sign in again.' }),
      headers: new Headers(),
    }) : ({
      ok: false, status: 401,
      text: async () => JSON.stringify({ code: 'AUTHENTICATION_REQUIRED' }),
      headers: new Headers(),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/auth/me')).rejects.toMatchObject({ status: 401, code: 'INVALID_REFRESH_TOKEN' });
  });

  test('renews the session for raw protected document responses', async () => {
    dashboardSession.setAccessToken('expired-access-token');
    dashboardSession.setCsrfToken('expired-csrf-token');
    const fetchMock = vi.fn(async (url, options) => {
      if (url.endsWith('/auth/refresh')) return {
        ok: true, status: 200,
        text: async () => JSON.stringify({ data: { accessToken: 'renewed-access-token', csrfToken: 'renewed-csrf-token' } }),
        headers: new Headers(),
      };
      if (options.headers.Authorization === 'Bearer expired-access-token') return {
        ok: false, status: 401, text: async () => JSON.stringify({ code: 'AUTHENTICATION_REQUIRED' }), headers: new Headers(),
      };
      return { ok: true, status: 200, blob: async () => new Blob(['document']), headers: new Headers({ 'content-type': 'application/pdf' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await apiRequest('/admin/tutors/tutor-1/documents/doc-1/content', {
      headers: { Accept: 'application/pdf,image/*' }, rawResponse: true,
    });
    expect(response.ok).toBe(true);
    await expect(response.blob()).resolves.toBeInstanceOf(Blob);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer renewed-access-token');
  });

  test('keeps the raw-response timeout active until the blob body is consumed', async () => {
    vi.useFakeTimers();
    try {
      let resolveBlob;
      const blobPromise = new Promise((resolve) => { resolveBlob = resolve; });
      vi.stubGlobal('fetch', vi.fn(async () => ({
        ok: true,
        status: 200,
        blob: () => blobPromise,
        headers: new Headers({ 'content-type': 'application/pdf' }),
      })));

      const response = await apiRequest('/admin/tutors/tutor-1/documents/doc-1/content', { rawResponse: true });
      expect(vi.getTimerCount()).toBe(1);
      const read = response.blob();
      resolveBlob(new Blob(['document']));
      await expect(read).resolves.toBeInstanceOf(Blob);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
