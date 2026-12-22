import assert from 'node:assert/strict';
import test from 'node:test';

import CsrfTokenService from '../../src/modules/auth/infrastructure/security/CsrfTokenService.js';
import { readCookie, serializeCookie } from '../../src/modules/auth/presentation/http/cookies.js';
import { getAuthErrorHttpStatus } from '../../src/modules/auth/presentation/errors/authErrorHttpStatus.js';
import requireDashboardCsrf from '../../src/modules/auth/presentation/middleware/requireDashboardCsrf.js';
import resolveClientType from '../../src/modules/auth/presentation/middleware/resolveClientType.js';

function createRequest(headers = {}) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  return {
    headers: normalizedHeaders,
    get(name) {
      return normalizedHeaders[name.toLowerCase()];
    },
  };
}

async function invoke(middleware, request) {
  let receivedError;
  await middleware(request, {}, (error) => {
    receivedError = error;
  });
  return receivedError;
}

test('CSRF tokens are bound to the refresh token and compared safely', () => {
  const csrfTokens = new CsrfTokenService('synthetic-test-secret-'.repeat(3));
  const token = csrfTokens.create('synthetic-refresh-token');

  assert.equal(csrfTokens.verify('synthetic-refresh-token', token), true);
  assert.equal(csrfTokens.verify('different-refresh-token', token), false);
  assert.equal(csrfTokens.verify('synthetic-refresh-token', 'invalid'), false);
});

test('refresh cookies are HttpOnly, Secure, path-scoped, and have an explicit SameSite value', () => {
  const serialized = serializeCookie('tutorlink_refresh', 'synthetic-refresh-token', {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: 2_592_000,
  });

  assert.match(serialized, /HttpOnly/);
  assert.match(serialized, /Secure/);
  assert.match(serialized, /SameSite=Strict/);
  assert.match(serialized, /Path=\/api\/v1\/auth/);
  assert.match(serialized, /Max-Age=2592000/);
  assert.equal(
    readCookie(createRequest({ cookie: `theme=dark; tutorlink_refresh=synthetic-refresh-token` }), 'tutorlink_refresh'),
    'synthetic-refresh-token',
  );
  assert.throws(
    () => serializeCookie('refresh', 'value', { sameSite: 'none', secure: false }),
    /must be Secure/,
  );
});

test('client type is required and normalized from the documented request header', () => {
  assert.equal(resolveClientType(createRequest({ 'x-client-type': ' Dashboard ' })), 'dashboard');
  assert.equal(resolveClientType(createRequest({ 'x-client-type': 'mobile' })), 'mobile');
  assert.throws(
    () => resolveClientType(createRequest()),
    (error) => error.code === 'INVALID_CLIENT_TYPE' && getAuthErrorHttpStatus(error) === 400,
  );
});

test('dashboard cookie-authenticated writes require the trusted Origin and CSRF token', async () => {
  const csrfTokens = new CsrfTokenService('synthetic-test-secret-'.repeat(3));
  const refreshToken = 'synthetic-refresh-token';
  const csrfToken = csrfTokens.create(refreshToken);
  const middleware = requireDashboardCsrf({
    csrfTokens,
    dashboardOrigin: 'https://dashboard.example.test',
  });

  const valid = await invoke(
    middleware,
    createRequest({
      'x-client-type': 'dashboard',
      'x-csrf-token': csrfToken,
      origin: 'https://dashboard.example.test',
      cookie: `tutorlink_refresh=${refreshToken}`,
    }),
  );
  const wrongOrigin = await invoke(
    middleware,
    createRequest({
      'x-client-type': 'dashboard',
      'x-csrf-token': csrfToken,
      origin: 'https://attacker.example.test',
      cookie: `tutorlink_refresh=${refreshToken}`,
    }),
  );
  const wrongCsrf = await invoke(
    middleware,
    createRequest({
      'x-client-type': 'dashboard',
      'x-csrf-token': 'wrong-token',
      origin: 'https://dashboard.example.test',
      cookie: `tutorlink_refresh=${refreshToken}`,
    }),
  );

  assert.equal(valid, undefined);
  assert.equal(getAuthErrorHttpStatus(wrongOrigin), 403);
  assert.equal(getAuthErrorHttpStatus(wrongCsrf), 403);
});
