import AuthError from '../../domain/AuthError.js';
import { readCookie } from '../http/cookies.js';

function forbidden() {
  return new AuthError({
    code: 'CSRF_VALIDATION_FAILED',
    message: 'The request could not be verified.',
  });
}

export default function requireDashboardCsrf({
  csrfTokens,
  dashboardOrigin,
  refreshCookieName = 'tutorlink_refresh',
}) {
  return function validateDashboardRequest(request, response, next) {
    if (request.get('x-client-type')?.trim().toLowerCase() !== 'dashboard') {
      return next();
    }

    const refreshToken = readCookie(request, refreshCookieName);
    const csrfToken = request.get('x-csrf-token');
    const requestOrigin = request.get('origin');
    if (
      requestOrigin !== dashboardOrigin ||
      !refreshToken ||
      !csrfTokens.verify(refreshToken, csrfToken)
    ) {
      return next(forbidden());
    }

    return next();
  };
}
