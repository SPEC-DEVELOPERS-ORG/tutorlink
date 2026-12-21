import assert from 'node:assert/strict';
import test from 'node:test';

import createAuthenticate from '../../src/modules/auth/presentation/middleware/authenticate.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';
import requireResourceOwner from '../../src/modules/auth/presentation/middleware/requireResourceOwner.js';
import { getAuthErrorHttpStatus } from '../../src/modules/auth/presentation/errors/authErrorHttpStatus.js';

const accessToken = 'synthetic-access-token';
const activeUser = {
  id: 'user-1',
  role: 'parent',
  status: 'active',
  mustChangePassword: false,
};
const activeSession = {
  id: 'session-1',
  userId: 'user-1',
};

function createRequest(token = accessToken) {
  return {
    auth: undefined,
    get(name) {
      if (name.toLowerCase() !== 'authorization' || token == null) return undefined;
      return `Bearer ${token}`;
    },
  };
}

async function invoke(middleware, request = createRequest()) {
  let receivedError;
  let calledNext = false;
  await middleware(request, {}, (error) => {
    receivedError = error;
    calledNext = true;
  });
  return { error: receivedError, calledNext, request };
}

function createAuthenticateMiddleware({ user = activeUser, session = activeSession, verify } = {}) {
  return createAuthenticate({
    accessTokens: { verify: verify ?? (async () => ({ userId: 'user-1', sessionId: 'session-1' })) },
    userRepository: { findById: async () => user },
    sessionRepository: { findActiveById: async () => session },
    clock: () => new Date('2026-12-20T00:00:00.000Z'),
  });
}

test('authentication rejects a missing access token', async () => {
  const result = await invoke(createAuthenticateMiddleware()(), createRequest(null));
  assert.equal(getAuthErrorHttpStatus(result.error), 401);
});

test('authentication rejects invalid or expired access tokens', async () => {
  const result = await invoke(
    createAuthenticateMiddleware({ verify: async () => { throw new Error('expired'); } })(),
  );
  assert.equal(getAuthErrorHttpStatus(result.error), 401);
});

test('authentication rejects a revoked session and loads the current account role', async () => {
  const revoked = await invoke(createAuthenticateMiddleware({ session: null })());
  assert.equal(getAuthErrorHttpStatus(revoked.error), 401);

  const authenticated = await invoke(createAuthenticateMiddleware()());
  assert.equal(authenticated.error, undefined);
  assert.deepEqual(authenticated.request.auth, {
    userId: 'user-1',
    role: 'parent',
    sessionId: 'session-1',
    mustChangePassword: false,
  });
});

test('authentication rejects a session from a superseded credential version', async () => {
  const result = await invoke(
    createAuthenticateMiddleware({
      user: { ...activeUser, credentialVersion: 2 },
      session: { ...activeSession, credentialVersion: 1 },
    })(),
  );

  assert.equal(getAuthErrorHttpStatus(result.error), 401);
  assert.equal(result.error.code, 'AUTHENTICATION_REQUIRED');
});

test('authentication retries a credential-version mismatch once after a concurrent password change', async () => {
  let sessionReads = 0;
  const middleware = createAuthenticate({
    accessTokens: { verify: async () => ({ userId: 'user-1', sessionId: 'session-1' }) },
    userRepository: {
      findById: async () => ({ ...activeUser, credentialVersion: 1 }),
    },
    sessionRepository: {
      findActiveById: async () => {
        sessionReads += 1;
        return { ...activeSession, credentialVersion: sessionReads === 1 ? 0 : 1 };
      },
    },
  });
  const result = await invoke(middleware());

  assert.equal(result.error, undefined);
  assert.equal(sessionReads, 2);
  assert.equal(result.request.auth.sessionId, 'session-1');
});

test('authentication blocks suspended and deactivated accounts immediately', async () => {
  for (const status of ['suspended', 'deactivated']) {
    const result = await invoke(
      createAuthenticateMiddleware({ user: { ...activeUser, status } })(),
    );
    assert.equal(getAuthErrorHttpStatus(result.error), 403);
    assert.equal(result.error.code, 'ACCOUNT_RESTRICTED');
  }
});

test('mandatory password changes restrict protected requests except the allowed operation', async () => {
  const requireChange = createAuthenticateMiddleware({
    user: { ...activeUser, mustChangePassword: true },
  });
  const blocked = await invoke(requireChange());
  const allowed = await invoke(requireChange({ allowMustChangePassword: true }));

  assert.equal(blocked.error.code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal(getAuthErrorHttpStatus(blocked.error), 403);
  assert.equal(allowed.error, undefined);
});

test('role authorization blocks the wrong role and allows an explicitly permitted role', async () => {
  const request = createRequest();
  request.auth = { userId: 'user-1', role: 'parent' };

  const denied = await invoke(authorizeRoles('administrator'), request);
  assert.equal(getAuthErrorHttpStatus(denied.error), 403);
  assert.equal(denied.error.code, 'FORBIDDEN');

  const allowed = await invoke(authorizeRoles('parent'), request);
  assert.equal(allowed.error, undefined);
});

test('resource ownership failures are concealed as not found', async () => {
  const ownerRequest = createRequest();
  ownerRequest.auth = { userId: 'user-1', role: 'parent' };
  const allowed = await invoke(requireResourceOwner((request) => request.params.userId), {
    ...ownerRequest,
    params: { userId: 'user-1' },
  });
  const denied = await invoke(requireResourceOwner((request) => request.params.userId), {
    ...ownerRequest,
    params: { userId: 'user-2' },
  });

  assert.equal(allowed.error, undefined);
  assert.equal(getAuthErrorHttpStatus(denied.error), 404);
  assert.equal(denied.error.code, 'RESOURCE_NOT_FOUND');
});

test('resource ownership middleware requires authentication first', async () => {
  const request = createRequest();
  request.auth = undefined;

  const result = await invoke(
    requireResourceOwner(() => 'user-1'),
    request,
  );
  assert.equal(result.error.code, 'AUTHENTICATION_REQUIRED');
  assert.equal(getAuthErrorHttpStatus(result.error), 401);
});
