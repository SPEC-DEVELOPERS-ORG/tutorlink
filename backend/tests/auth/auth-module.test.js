import assert from 'node:assert/strict';
import test from 'node:test';

import createAuthModule from '../../src/modules/auth/index.js';

function validConfig(overrides = {}) {
  return {
    jwtAccessSecret: 'synthetic-test-secret-'.repeat(3),
    jwtAccessExpiresIn: '15m',
    refreshTokenExpiresIn: '30d',
    passwordPolicy: { minLength: 12, maxLength: 128 },
    mobileRefreshTokenInResponse: true,
    dashboardOrigin: 'https://dashboard.example.test',
    refreshCookieSameSite: 'strict',
    refreshCookieSecure: true,
    passwordChangeSessionScope: 'others',
    ...overrides,
  };
}

test('auth module exposes only its documented auth and self-password routes', () => {
  const authModule = createAuthModule({ config: validConfig() });
  const authRoutes = authModule.authRoutes.stack.map((layer) => ({
    method: Object.keys(layer.route.methods)[0],
    path: layer.route.path,
  }));
  const accountRoutes = authModule.userAccountRoutes.stack.map((layer) => ({
    method: Object.keys(layer.route.methods)[0],
    path: layer.route.path,
  }));

  assert.deepEqual(authRoutes, [
    { method: 'post', path: '/register' },
    { method: 'post', path: '/login' },
    { method: 'post', path: '/refresh' },
    { method: 'post', path: '/logout' },
    { method: 'get', path: '/me' },
  ]);
  assert.deepEqual(accountRoutes, [{ method: 'patch', path: '/me/password' }]);
  assert.equal(typeof authModule.revokeUserSessions, 'function');
  assert.equal(typeof authModule.authenticate, 'function');
  assert.equal(typeof authModule.authorizeRoles, 'function');
  assert.equal(typeof authModule.requireResourceOwner, 'function');
  assert.equal(typeof authModule.toAuthHttpError, 'function');
  assert.equal(Object.hasOwn(authModule, 'userRepository'), false);
});

test('auth module requires the outstanding password, cookie, and revocation configuration', () => {
  for (const override of [
    { passwordPolicy: undefined },
    { passwordPolicy: { minLength: 0, maxLength: 128 } },
    { mobileRefreshTokenInResponse: undefined },
    { refreshCookieSameSite: undefined },
    { refreshCookieSecure: false },
    { refreshCookieSameSite: 'none', refreshCookieSecure: false },
    { dashboardOrigin: 'https://dashboard.example.test/path' },
    { passwordChangeSessionScope: undefined },
    { passwordChangeSessionScope: 'invalid' },
  ]) {
    assert.throws(() => createAuthModule({ config: validConfig(override) }), TypeError);
  }
});

test('auth module returns request contact data without phone numbers for deactivated accounts', async () => {
  const selected = [];
  const accounts = new Map([
    ['active-user', { fullName: 'Active Example', phoneNumber: '+251911111111', status: 'active' }],
    ['deactivated-user', { fullName: 'Former Example', phoneNumber: '+251922222222', status: 'deactivated' }],
  ]);
  const User = {
    findById(id) {
      return {
        select(fields) {
          selected.push(fields);
          return this;
        },
        lean() { return this; },
        exec: async () => accounts.get(String(id)) ?? null,
      };
    },
  };
  const authModule = createAuthModule({ config: validConfig(), models: { User } });

  assert.deepEqual(await authModule.getRequestContactDetails('active-user'), {
    fullName: 'Active Example',
    accountStatus: 'active',
    phoneNumber: '+251911111111',
  });
  assert.deepEqual(await authModule.getRequestContactDetails('deactivated-user'), {
    fullName: 'Former Example',
    accountStatus: 'deactivated',
  });
  assert.equal(await authModule.getRequestContactDetails('missing-user'), null);
  assert.deepEqual(selected, ['+phoneNumber fullName status', '+phoneNumber fullName status', '+phoneNumber fullName status']);
});
