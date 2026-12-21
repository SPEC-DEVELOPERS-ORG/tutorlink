import { ENV } from '../../config/env';

const ACCESS_TOKEN_KEY = 'tutorlink.adminAccessToken';
const CSRF_TOKEN_KEY = 'tutorlink.adminCsrfToken';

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

export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ENV.REQUEST_TIMEOUT_MS);
  const accessToken = dashboardSession.getAccessToken();
  const csrfToken = dashboardSession.getCsrfToken();

  try {
    const response = await fetch(`${ENV.API_BASE_URL}${path}`, {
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

    const body = await readJson(response);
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
  } finally {
    clearTimeout(timeout);
  }
}