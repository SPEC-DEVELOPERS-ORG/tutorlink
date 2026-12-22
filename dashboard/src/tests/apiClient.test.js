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
});