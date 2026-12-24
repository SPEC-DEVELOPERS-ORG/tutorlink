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
let refreshRequest = null;
let refreshRequestGeneration = null;

export function setMobileUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

async function readPayload(response) {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  if (!text.trim()) return null;
  if (!contentType.includes('application/json')) {
    if (response.ok) {
      throw new ApiError({
        status: response.status,
        code: 'INVALID_JSON_RESPONSE',
        message: 'The server returned an unexpected response format.',
      });
    }
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (response.ok) {
      throw new ApiError({
        status: response.status,
        code: 'INVALID_JSON_RESPONSE',
        message: 'The server returned an invalid JSON response.',
      });
    }
    return null;
  }
}

async function renewMobileAccessToken(generation) {
  if (!refreshRequest || refreshRequestGeneration !== generation) {
    refreshRequestGeneration = generation;
    refreshRequest = (async () => {
      const refreshToken = await authStorage.getRefreshToken();
      if (!refreshToken) throw new ApiError({ status: 401, code: 'INVALID_REFRESH_TOKEN', message: 'Sign in again to continue.' });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), ENV.REQUEST_TIMEOUT_MS);
      let response;
      let payload;
      try {
        response = await fetch(buildUrl('/auth/refresh'), {
          method: 'POST',
          signal: controller.signal,
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'x-client-type': 'mobile' },
          body: JSON.stringify({ refreshToken }),
        });
        payload = await readPayload(response);
      } finally {
        clearTimeout(timeout);
      }
      if (!response.ok) throw new ApiError({ status: response.status, code: payload?.code || 'INVALID_REFRESH_TOKEN', message: payload?.message || 'Your session has expired.' });
      const result = payload?.data ?? payload;
      if (!result?.accessToken) throw new ApiError({ status: 502, code: 'INVALID_REFRESH_RESPONSE', message: 'Could not restore your session.' });
      if (!authStorage.isSessionGeneration(generation)) throw new ApiError({ status: 0, code: 'SESSION_CHANGED', message: 'Your session changed. Please retry.' });
      await authStorage.setAccessToken(result.accessToken);
      if (result.refreshToken) await authStorage.setRefreshToken(result.refreshToken);
      return result.accessToken;
    })().finally(() => {
      if (refreshRequestGeneration === generation) {
        refreshRequest = null;
        refreshRequestGeneration = null;
      }
    });
  }
  return refreshRequest;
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
  const { query, body, headers, skipAuth, skipUnauthorizedRedirect, preserveResponse, sessionAccessToken, sessionGeneration, ...rest } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ENV.REQUEST_TIMEOUT_MS);

  try {
    const requestGeneration = sessionGeneration ?? authStorage.getSessionGeneration();
    if (!authStorage.isSessionGeneration(requestGeneration)) {
      throw new ApiError({ status: 0, code: 'SESSION_CHANGED', message: 'Your session changed. Please retry.' });
    }
    const token = skipAuth ? null : (sessionAccessToken ?? await authStorage.getAccessToken());
    const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
    const response = await fetch(buildUrl(path, query), {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(body !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: 'application/json',
        'x-client-type': 'mobile',
        ...headers,
      },
      body: body !== undefined ? (multipart ? body : JSON.stringify(body)) : undefined,
    });

    const payload = await readPayload(response);

    if (!response.ok) {
      if (response.status === 403 && payload?.code === 'PASSWORD_CHANGE_REQUIRED' && token) {
        if (authStorage.isSessionGeneration(requestGeneration)) {
          unauthorizedHandler?.(payload.code, requestGeneration);
        }
      }
      if (
        response.status === 401 && payload?.code === 'AUTHENTICATION_REQUIRED' && token &&
        !skipAuth && !rest.skipSessionRefresh
      ) {
        try {
          const activeToken = await authStorage.getAccessToken();
          const renewedToken = activeToken && activeToken !== token
            ? activeToken
            : await renewMobileAccessToken(requestGeneration);
          return await apiRequest(path, {
            ...options,
            sessionAccessToken: renewedToken,
            sessionGeneration: requestGeneration,
            skipSessionRefresh: true,
          });
        } catch (refreshError) {
          if (refreshError.status === 401 || refreshError.status === 403) {
            const stillCurrent = authStorage.isSessionGeneration(requestGeneration);
            if (stillCurrent && !skipUnauthorizedRedirect && unauthorizedHandler) unauthorizedHandler(undefined, requestGeneration);
            else if (stillCurrent) await authStorage.clearSession();
          }
          throw refreshError;
        }
      }
      if (response.status === 401 && !skipUnauthorizedRedirect && unauthorizedHandler) {
        if (authStorage.isSessionGeneration(requestGeneration)) unauthorizedHandler(undefined, requestGeneration);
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

    if (preserveResponse) return payload;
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
