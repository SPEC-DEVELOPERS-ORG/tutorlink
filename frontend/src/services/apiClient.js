import { ENV } from '../config/env';
import { authStorage } from './authStorage';

export class ApiError extends Error {
  constructor({ status, code, message, details, isNetworkError, isEndpointUnavailable }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isNetworkError = Boolean(isNetworkError);
    this.isEndpointUnavailable = Boolean(isEndpointUnavailable);
  }
}

let unauthorizedHandler = null;

export function setMobileUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function buildUrl(path, query) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${ENV.API_BASE_URL}${normalized}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

export async function apiRequest(path, options = {}) {
  const { query, body, headers, skipAuth, skipUnauthorizedRedirect, ...rest } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ENV.REQUEST_TIMEOUT_MS);

  try {
    const capturedGeneration = authStorage.getSessionGeneration();
    const originalToken = skipAuth ? null : await authStorage.getAccessToken();
    let token = originalToken;
    let response = await fetch(buildUrl(path, query), {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'x-client-type': 'mobile',
        Accept: 'application/json',
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    let contentType = response.headers.get('content-type') || '';
    let payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null;

    if (
      response.status === 401 &&
      !skipAuth &&
      !skipUnauthorizedRedirect &&
      unauthorizedHandler
    ) {
      const refreshToken = await authStorage.getRefreshToken();
      if (refreshToken) {
        try {
          const refreshResponse = await fetch(buildUrl('/auth/refresh'), {
            method: 'POST',
            signal: controller.signal,
            headers: {
              'Content-Type': 'application/json',
              'x-client-type': 'mobile',
              Accept: 'application/json',
            },
            body: JSON.stringify({ refreshToken }),
          });
          const refreshContentType = refreshResponse.headers.get('content-type') || '';
          const refreshPayload = refreshContentType.includes('application/json')
            ? await refreshResponse.json().catch(() => null)
            : null;

          if (refreshResponse.ok) {
            const session = refreshPayload?.data ?? refreshPayload;
            if (session?.accessToken) {
              if (authStorage.isSessionGeneration(capturedGeneration)) {
                await authStorage.setAccessToken(session.accessToken);
                if (session.refreshToken) {
                  await authStorage.setRefreshToken(session.refreshToken);
                }
                token = session.accessToken;
              } else {
                throw new ApiError({
                  status: 401,
                  code: 'SESSION_CHANGED',
                  message: 'The session changed during this request.',
                });
              }
              response = await fetch(buildUrl(path, query), {
                ...rest,
                signal: controller.signal,
                headers: {
                  ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                  Authorization: `Bearer ${token}`,
                  'x-client-type': 'mobile',
                  Accept: 'application/json',
                  ...headers,
                },
                body: body !== undefined ? JSON.stringify(body) : undefined,
              });
              contentType = response.headers.get('content-type') || '';
              payload = contentType.includes('application/json')
                ? await response.json().catch(() => null)
                : null;
            }
          } else if (refreshResponse.status === 401 || refreshResponse.status === 403) {
            if (authStorage.isSessionGeneration(capturedGeneration)) {
              await authStorage.clearSession();
              unauthorizedHandler(token);
            }
          }
        } catch (refreshError) {
          throw refreshError;
        }
      } else {
        if (authStorage.isSessionGeneration(capturedGeneration)) {
          await authStorage.clearSession();
          unauthorizedHandler(originalToken);
        }
      }
    }

    if (!response.ok) {
      if (response.status === 401 && !skipUnauthorizedRedirect && unauthorizedHandler) {
        unauthorizedHandler(token || originalToken);
      }

      const message =
        (typeof payload?.message === 'string' && payload.message) ||
        (typeof payload?.error === 'string' && payload.error) ||
        `Request failed (${response.status})`;

      throw new ApiError({
        status: response.status,
        code:
          (typeof payload?.code === 'string' && payload.code) ||
          (response.status === 404 || response.status === 501
            ? 'ENDPOINT_UNAVAILABLE'
            : `HTTP_${response.status}`),
        message,
        details: payload?.errors,
        isEndpointUnavailable: response.status === 404 || response.status === 501,
      });
    }

    if (payload && typeof payload === 'object' && 'data' in payload) {
      return payload.data;
    }
    return payload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    throw new ApiError({
      status: 0,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: isTimeout
        ? 'Request timed out. Please check your connection and try again.'
        : 'Cannot connect to TutorLink server. Verify your network or API URL.',
      isNetworkError: true,
    });
  } finally {
    clearTimeout(timeout);
  }
}
