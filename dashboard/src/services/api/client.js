import { ENV } from '../../config/env';

const ACCESS_TOKEN_KEY = 'tutorlink.adminAccessToken';
const CSRF_TOKEN_KEY = 'tutorlink.adminCsrfToken';
let sessionRefreshPromise = null;
let completedSessionRefresh = null;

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

async function attemptRequest(path, options, accessToken, csrfToken, rawResponse = false) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ENV.REQUEST_TIMEOUT_MS);
  let responseBodyPending = false;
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
    if (rawResponse && response.ok) {
      const readBlob = response.blob.bind(response);
      Object.defineProperty(response, 'blob', {
        configurable: true,
        value: () => readBlob().finally(() => clearTimeout(timeout)),
      });
      responseBodyPending = true;
      return { response, body: null };
    }
    return { response, body: await readJson(response) };
  } finally {
    if (!responseBodyPending) clearTimeout(timeout);
  }
}

function isSessionCurrent(session) {
  return dashboardSession.getAccessToken() === session.accessToken &&
    dashboardSession.getCsrfToken() === session.csrfToken;
}

function renewAdministratorSession(session) {
  const previousRefresh = completedSessionRefresh;
  if (
    previousRefresh?.session.accessToken === session.accessToken &&
    previousRefresh?.session.csrfToken === session.csrfToken &&
    isSessionCurrent(previousRefresh.refreshed)
  ) {
    return Promise.resolve(previousRefresh.refreshed);
  }

  const isSameOwner = sessionRefreshPromise &&
    sessionRefreshPromise.session.accessToken === session.accessToken &&
    sessionRefreshPromise.session.csrfToken === session.csrfToken;
  if (!isSameOwner) {
    const refresh = import('./adminApi')
      .then(({ refreshAdministratorSession }) => refreshAdministratorSession(session))
      .then((refreshed) => {
        completedSessionRefresh = { session, refreshed };
        return refreshed;
      })
      .finally(() => {
        if (sessionRefreshPromise?.promise === refresh) sessionRefreshPromise = null;
      });
    sessionRefreshPromise = { session, promise: refresh };
  }
  return sessionRefreshPromise.promise;
}

export async function apiRequest(path, options = {}) {
  try {
    const { skipSessionRefresh, sessionOwner, rawResponse = false, ...requestOptions } = options;
    const session = sessionOwner || {
      accessToken: dashboardSession.getAccessToken(),
      csrfToken: dashboardSession.getCsrfToken(),
    };
    let { response, body } = await attemptRequest(
      path,
      requestOptions,
      session.accessToken,
      session.csrfToken,
      rawResponse,
    );

    if (
      response.status === 401 &&
      body?.code === 'AUTHENTICATION_REQUIRED' &&
      path !== '/auth/login' &&
      path !== '/auth/logout' &&
      path !== '/auth/refresh' &&
      path !== '/users/me/password' &&
      body?.code !== 'INVALID_CURRENT_PASSWORD' &&
      skipSessionRefresh !== true
    ) {
      try {
        const refreshed = await renewAdministratorSession(session);
        if (!isSessionCurrent({
          accessToken: refreshed?.accessToken,
          csrfToken: refreshed?.csrfToken,
        })) {
          const error = new Error('The administrator session changed while it was being renewed.');
          error.code = 'SESSION_CHANGED';
          throw error;
        }
        if (refreshed?.accessToken) {
          ({ response, body } = await attemptRequest(
            path,
            requestOptions,
            refreshed.accessToken,
            refreshed.csrfToken,
            rawResponse,
          ));
        }
      } catch (refreshError) {
        if (refreshError?.code === 'SESSION_CHANGED') throw refreshError;
        if (refreshError?.status === 401 || refreshError?.status === 403) throw refreshError;
        const error = new Error('The administrator session could not be renewed. Please retry.');
        error.code = 'SESSION_REFRESH_FAILED';
        error.cause = refreshError;
        throw error;
      }
    }

    if (!response.ok) {
      const error = new Error(body?.message || 'Unable to complete the request.');
      error.status = response.status;
      error.code = body?.code;
      error.details = body?.errors;
      throw error;
    }

    return rawResponse ? response : body;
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
