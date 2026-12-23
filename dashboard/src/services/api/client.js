import { ENV } from '../../config/env';

const ACCESS_TOKEN_KEY = 'tutorlink.adminAccessToken';
const CSRF_TOKEN_KEY = 'tutorlink.adminCsrfToken';
let sessionRefreshPromise = null;

export const dashboardSession = {
  getAccessToken() {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  },
  setAccessToken(token) {
    if (token) sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  },
  clearAccessToken() {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  },
  getCsrfToken() {
    return sessionStorage.getItem(CSRF_TOKEN_KEY);
  },
  setCsrfToken(token) {
    if (token) sessionStorage.setItem(CSRF_TOKEN_KEY, token);
  },
  clearCsrfToken() {
    sessionStorage.removeItem(CSRF_TOKEN_KEY);
  },
  clear() {
    this.clearAccessToken();
    this.clearCsrfToken();
  },
};

async function readJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function attemptRequest(path, options, accessToken, csrfToken) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ENV.REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${ENV.API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'x-client-type': 'dashboard',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        ...options.headers,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

function renewAdministratorSession() {
  if (!sessionRefreshPromise) {
    sessionRefreshPromise = import('./adminApi')
      .then(({ refreshAdministratorSession }) => refreshAdministratorSession())
      .finally(() => {
        sessionRefreshPromise = null;
      });
  }
  return sessionRefreshPromise;
}

export async function apiRequest(path, options = {}) {
  try {
    let response = await attemptRequest(
      path,
      options,
      dashboardSession.getAccessToken(),
      dashboardSession.getCsrfToken(),
    );

    let body = await readJson(response);
    if (
      response.status === 401 &&
      body?.code === 'AUTHENTICATION_REQUIRED' &&
      path !== '/auth/login' &&
      path !== '/auth/logout' &&
      path !== '/auth/refresh' &&
      path !== '/users/me/password' &&
      body?.code !== 'INVALID_CURRENT_PASSWORD' &&
      options.skipSessionRefresh !== true
    ) {
      try {
        const refreshed = await renewAdministratorSession();
        if (refreshed?.accessToken) {
          response = await attemptRequest(
            path,
            options,
            refreshed.accessToken,
            refreshed.csrfToken,
          );
          body = await readJson(response);
        }
      } catch {
        // Preserve the original 401 response if refresh cannot be completed.
      }
    }

    if (!response.ok) {
      const error = new Error(body?.message || 'Unable to complete the request.');
      error.status = response.status;
      error.code = body?.code;
      error.details = body?.errors;
      throw error;
    }

    return body;
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeoutError = new Error('The request timed out. Please try again.');
      timeoutError.code = 'REQUEST_TIMEOUT';
      throw timeoutError;
    }
    if (error instanceof TypeError) {
      const networkError = new Error(
        'Could not connect to TutorLink. Check your connection and API configuration.',
      );
      networkError.code = 'NETWORK_ERROR';
      throw networkError;
    }
    throw error;
  }
}
