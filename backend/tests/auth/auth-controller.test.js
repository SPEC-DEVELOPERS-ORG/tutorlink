import assert from 'node:assert/strict';
import test from 'node:test';

import createAuthController from '../../src/modules/auth/presentation/controllers/AuthController.js';

function createResponse() {
  return {
    headers: new Map(),
    statusCode: null,
    body: undefined,
    ended: false,
    set(name, value) {
      this.headers.set(name.toLowerCase(), value);
      return this;
    },
    append(name, value) {
      const key = name.toLowerCase();
      const previous = this.headers.get(key);
      this.headers.set(key, previous ? `${previous}, ${value}` : value);
      return this;
    },
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

function createRequest({ headers = {}, body = {} } = {}) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  return {
    body,
    headers: normalizedHeaders,
    auth: { userId: 'synthetic-user-id', sessionId: 'synthetic-session-id' },
    get(name) {
      return normalizedHeaders[name.toLowerCase()];
    },
  };
}

function makeController(overrides = {}) {
  const calls = {};
  const controller = createAuthController({
    registerUser: async (input) => {
      calls.register = input;
      return { id: 'synthetic-user-id', fullName: input.fullName, role: input.role };
    },
    loginUser: async (input) => {
      calls.login = input;
      return {
        accessToken: 'synthetic-access-token',
        refreshToken: 'synthetic-refresh-token',
        csrfToken: 'synthetic-csrf-token',
        refreshExpiresAt: new Date('2027-01-19T00:00:00.000Z'),
        user: { id: 'synthetic-user-id', fullName: 'Parent Example', role: 'parent' },
      };
    },
    refreshAccessToken: async (input) => {
      calls.refresh = input;
      return {
        accessToken: 'synthetic-refreshed-access-token',
        csrfToken: 'synthetic-csrf-token',
        refreshExpiresAt: new Date('2027-01-19T00:00:00.000Z'),
        user: { id: 'synthetic-user-id', fullName: 'Parent Example', role: 'parent' },
      };
    },
    logoutUser: async (input) => {
      calls.logout = input;
    },
    getCurrentUser: async () => ({ id: 'synthetic-user-id', role: 'parent' }),
    changeOwnPassword: async () => ({ passwordChanged: true }),
    passwordPolicy: { minLength: 12, maxLength: 128 },
    mobileRefreshTokenInResponse: true,
    refreshLifetimeMs: 30 * 24 * 60 * 60 * 1_000,
    refreshCookie: {
      name: 'tutorlink_refresh',
      path: '/api/v1/auth',
      secure: true,
      sameSite: 'strict',
    },
    ...overrides,
  });

  return { controller, calls };
}

test('dashboard login puts refresh credentials only in an HttpOnly cookie', async () => {
  const { controller, calls } = makeController();
  const request = createRequest({
    headers: { 'x-client-type': 'dashboard' },
    body: { phoneNumber: '0911111111', password: 'synthetic-password' },
  });
  const response = createResponse();

  await controller.login(request, response);

  assert.equal(calls.login.clientType, 'dashboard');
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(response.headers.get('set-cookie'), /HttpOnly/);
  assert.match(response.headers.get('set-cookie'), /Secure/);
  assert.equal(Object.hasOwn(response.body.data, 'refreshToken'), false);
  assert.equal(response.body.data.csrfToken, 'synthetic-csrf-token');
});

test('mobile login returns the refresh token in the documented login body only', async () => {
  const { controller, calls } = makeController();
  const request = createRequest({
    headers: { 'x-client-type': 'mobile' },
    body: { phoneNumber: '0911111111', password: 'synthetic-password' },
  });
  const response = createResponse();

  await controller.login(request, response);

  assert.equal(calls.login.clientType, 'mobile');
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.body.data.refreshToken, 'synthetic-refresh-token');
  assert.equal(response.headers.has('set-cookie'), false);
});

test('dashboard refresh reads its HttpOnly cookie and returns no replacement refresh token', async () => {
  const { controller, calls } = makeController();
  const request = createRequest({
    headers: {
      'x-client-type': 'dashboard',
      cookie: 'tutorlink_refresh=synthetic-refresh-token',
    },
  });
  const response = createResponse();

  await controller.refresh(request, response);

  assert.deepEqual(calls.refresh, {
    refreshToken: 'synthetic-refresh-token',
    clientType: 'dashboard',
  });
  assert.equal(Object.hasOwn(response.body.data, 'refreshToken'), false);
  assert.equal(response.body.data.csrfToken, 'synthetic-csrf-token');
});

test('mobile refresh returns a new access token without rotating the refresh token', async () => {
  const { controller, calls } = makeController();
  const request = createRequest({
    headers: { 'x-client-type': 'mobile' },
    body: { refreshToken: 'synthetic-refresh-token' },
  });
  const response = createResponse();

  await controller.refresh(request, response);

  assert.deepEqual(calls.refresh, {
    refreshToken: 'synthetic-refresh-token',
    clientType: 'mobile',
  });
  assert.equal(response.body.data.accessToken, 'synthetic-refreshed-access-token');
  assert.equal(Object.hasOwn(response.body.data, 'refreshToken'), false);
  assert.equal(response.headers.has('set-cookie'), false);
});

test('dashboard logout revokes its own cookie session and clears the cookie', async () => {
  const { controller, calls } = makeController();
  const request = createRequest({
    headers: {
      'x-client-type': 'dashboard',
      cookie: 'tutorlink_refresh=synthetic-refresh-token',
    },
  });
  const response = createResponse();

  await controller.logout(request, response);

  assert.deepEqual(calls.logout, { refreshToken: 'synthetic-refresh-token' });
  assert.equal(response.statusCode, 204);
  assert.equal(response.ended, true);
  assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
});
