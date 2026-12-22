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
    const requestGeneration = authStorage.getSessionGeneration();
    const token = skipAuth ? null : await authStorage.getAccessToken();
    const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
    const response = await fetch(buildUrl(path, query), {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(body !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: 'application/json',
        ...headers,
      },
      body: body !== undefined ? (multipart ? body : JSON.stringify(body)) : undefined,
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok) {
      if (response.status === 401 && !skipUnauthorizedRedirect && unauthorizedHandler) {
        const currentToken = await authStorage.getAccessToken();
        if (
          authStorage.isSessionGeneration(requestGeneration) &&
          (!token || token === currentToken)
        ) {
          unauthorizedHandler(token);
        }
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
