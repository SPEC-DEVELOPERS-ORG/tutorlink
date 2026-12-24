import assert from 'node:assert/strict';
import test from 'node:test';

import AuthError from '../../src/modules/auth/domain/AuthError.js';
import createLoginUser from '../../src/modules/auth/application/use-cases/loginUser.js';
import createLogoutUser from '../../src/modules/auth/application/use-cases/logoutUser.js';
import createRefreshAccessToken from '../../src/modules/auth/application/use-cases/refreshAccessToken.js';
import createRegisterUser from '../../src/modules/auth/application/use-cases/registerUser.js';
import createRevokeUserSessions from '../../src/modules/auth/application/use-cases/revokeUserSessions.js';
import createGetCurrentUser from '../../src/modules/auth/application/use-cases/getCurrentUser.js';
import createChangeOwnPassword from '../../src/modules/auth/application/use-cases/changeOwnPassword.js';
import createAuthenticate from '../../src/modules/auth/presentation/middleware/authenticate.js';
import { getAuthErrorHttpStatus } from '../../src/modules/auth/presentation/errors/authErrorHttpStatus.js';
import {
  createRefreshToken,
  hashRefreshToken,
} from '../../src/modules/auth/infrastructure/security/refreshTokens.js';

function createUserRepository(user = null) {
  const created = [];
  return {
    created,
    async findByPhoneNumber(phoneNumber) {
      return user?.phoneNumber === phoneNumber ? user : null;
    },
    async findById(userId) {
      return user?.id === userId ? user : null;
    },
    async create(value) {
      created.push(value);
      return { id: 'new-user', ...value };
    },
  };
}

async function getRejectedError(promise) {
  let rejectedError;
  await assert.rejects(promise, (error) => {
    rejectedError = error;
    return true;
  });
  return rejectedError;
}

test('registration accepts both Ethiopian mobile prefixes and stores only a password hash', async () => {
  const userRepository = createUserRepository();
  const registerUser = createRegisterUser({
    userRepository,
    passwordHasher: { hash: async (password) => `hash:${password}` },
  });

  const parent = await registerUser({
    fullName: ' Parent Example ',
    phoneNumber: '0711111111',
    password: 'synthetic-password',
    role: 'parent',
  });
  const tutor = await registerUser({
    fullName: 'Tutor Example',
    phoneNumber: '0911111111',
    password: 'synthetic-password',
    role: 'tutor',
  });

  assert.equal(parent.fullName, 'Parent Example');
  assert.equal(tutor.role, 'tutor');
  assert.equal(userRepository.created[0].phoneNumber, '+251711111111');
  assert.equal(userRepository.created[1].phoneNumber, '+251911111111');
  assert.equal(userRepository.created[0].passwordHash, 'hash:synthetic-password');
  assert.equal(Object.hasOwn(parent, 'passwordHash'), false);
});

test('registration refuses an administrator role and invalid phone numbers', async () => {
  const registerUser = createRegisterUser({
    userRepository: createUserRepository(),
    passwordHasher: { hash: async () => 'hash' },
  });

  await assert.rejects(
    registerUser({
      fullName: 'Admin Example',
      phoneNumber: '0911111111',
      password: 'synthetic-password',
      role: 'administrator',
    }),
    (error) => error instanceof AuthError && error.code === 'PUBLIC_ROLE_NOT_ALLOWED',
  );
  await assert.rejects(
    registerUser({
      fullName: 'Parent Example',
      phoneNumber: '0811111111',
      password: 'synthetic-password',
      role: 'parent',
    }),
    (error) => error instanceof AuthError && error.code === 'INVALID_PHONE_NUMBER',
  );
});

test('registration rejects missing data and duplicate phone numbers', async () => {
  const existingUser = {
    id: 'existing-user',
    phoneNumber: '+251911111111',
  };
  const registerUser = createRegisterUser({
    userRepository: createUserRepository(existingUser),
    passwordHasher: { hash: async () => 'hash' },
  });

  await assert.rejects(
    registerUser({ fullName: '', phoneNumber: '', password: '', role: 'parent' }),
    (error) => error instanceof AuthError && getAuthErrorHttpStatus(error) === 400,
  );
  await assert.rejects(
    registerUser({
      fullName: 'Parent Example',
      phoneNumber: '0911111111',
      password: 'synthetic-password',
      role: 'parent',
    }),
    (error) => error instanceof AuthError && getAuthErrorHttpStatus(error) === 409,
  );
});

test('login rejects wrong credentials with one generic authentication error', async () => {
  const users = createUserRepository({
    id: 'parent-1',
    phoneNumber: '+251911111111',
    passwordHash: 'stored-hash',
    role: 'parent',
    status: 'active',
    mustChangePassword: false,
  });
  const loginUser = createLoginUser({
    userRepository: users,
    sessionRepository: { create: async () => ({ id: 'session-1' }) },
    passwordHasher: {
      verify: async (_hash, password) => password === 'correct-password',
      verifyDummy: async () => false,
    },
    accessTokens: { issue: async () => 'synthetic-access-token' },
    refreshTokens: { create: () => 'synthetic-refresh-token', hash: () => 'synthetic-hash' },
    refreshLifetimeMs: 60_000,
  });

  const wrongPassword = await getRejectedError(
    loginUser({ phoneNumber: '0911111111', password: 'wrong-password', clientType: 'mobile' }),
  );
  const unknownPhone = await getRejectedError(
    loginUser({ phoneNumber: '0922222222', password: 'wrong-password', clientType: 'mobile' }),
  );

  assert.equal(wrongPassword.code, 'INVALID_CREDENTIALS');
  assert.equal(unknownPhone.code, 'INVALID_CREDENTIALS');
  assert.equal(wrongPassword.message, unknownPhone.message);
});

test('login stamps a new session with the verified credential version', async () => {
  let createdSession;
  const loginUser = createLoginUser({
    userRepository: createUserRepository({
      id: 'parent-1',
      phoneNumber: '+251911111111',
      passwordHash: 'stored-hash',
      role: 'parent',
      status: 'active',
      mustChangePassword: false,
      credentialVersion: 4,
    }),
    sessionRepository: {
      create: async (session) => {
        createdSession = session;
        return { id: 'session-1', ...session };
      },
    },
    passwordHasher: { verify: async () => true, verifyDummy: async () => false },
    accessTokens: { issue: async () => 'synthetic-access-token' },
    refreshTokens: { create: () => 'synthetic-refresh-token', hash: () => 'synthetic-hash' },
    refreshLifetimeMs: 60_000,
  });

  await loginUser({
    phoneNumber: '0911111111',
    password: 'correct-password',
    clientType: 'mobile',
  });

  assert.equal(createdSession.credentialVersion, 4);
});

test('a login session created after password replacement cannot authenticate', async () => {
  const currentUser = {
    id: 'parent-1',
    phoneNumber: '+251911111111',
    passwordHash: 'stored-hash',
    role: 'parent',
    status: 'active',
    mustChangePassword: false,
    credentialVersion: 0,
  };
  let createdSession;
  const loginUser = createLoginUser({
    userRepository: {
      findByPhoneNumber: async () => ({ ...currentUser }),
    },
    sessionRepository: {
      create: async (session) => {
        createdSession = { id: 'session-1', userId: 'parent-1', ...session };
        currentUser.credentialVersion = 1;
        return createdSession;
      },
    },
    passwordHasher: { verify: async () => true, verifyDummy: async () => false },
    accessTokens: {
      issue: async () => 'synthetic-access-token',
      verify: async () => ({ userId: 'parent-1', sessionId: 'session-1' }),
    },
    refreshTokens: { create: () => 'synthetic-refresh-token', hash: () => 'synthetic-hash' },
    refreshLifetimeMs: 60_000,
  });

  await loginUser({
    phoneNumber: '0911111111',
    password: 'old-password',
    clientType: 'mobile',
  });

  const authenticate = createAuthenticate({
    accessTokens: { verify: async () => ({ userId: 'parent-1', sessionId: 'session-1' }) },
    userRepository: { findById: async () => currentUser },
    sessionRepository: { findActiveById: async () => createdSession },
  });
  const request = {
    get(name) {
      return name.toLowerCase() === 'authorization'
        ? 'Bearer synthetic-access-token'
        : undefined;
    },
  };
  let receivedError;

  await authenticate()(request, {}, (error) => {
    receivedError = error;
  });

  assert.equal(receivedError.code, 'AUTHENTICATION_REQUIRED');
});

test('login refuses suspended and deactivated accounts after credential verification', async () => {
  const users = createUserRepository({
    id: 'tutor-1',
    phoneNumber: '+251911111111',
    passwordHash: 'stored-hash',
    role: 'tutor',
    status: 'suspended',
    mustChangePassword: false,
  });
  const loginUser = createLoginUser({
    userRepository: users,
    sessionRepository: { create: async () => assert.fail('Restricted account created a session') },
    passwordHasher: { verify: async () => true, verifyDummy: async () => false },
    accessTokens: { issue: async () => assert.fail('Restricted account received a token') },
    refreshTokens: { create: () => 'synthetic-refresh-token', hash: () => 'synthetic-hash' },
    refreshLifetimeMs: 60_000,
  });

  await assert.rejects(
    loginUser({ phoneNumber: '0911111111', password: 'correct-password', clientType: 'mobile' }),
    (error) => error instanceof AuthError && error.code === 'ACCOUNT_RESTRICTED',
  );
});

test('login reactivates an elapsed suspension after verifying the password', async () => {
  const now = new Date('2027-01-01T00:00:00.000Z');
  let reactivation;
  const userRepository = {
    async findByPhoneNumber() {
      return {
        id: 'tutor-1', phoneNumber: '+251911111111', passwordHash: 'stored-hash',
        role: 'tutor', status: 'suspended', mustChangePassword: false,
      };
    },
    async reactivateExpiredSuspension(userId, at) {
      reactivation = { userId, at };
      return {
        id: userId, fullName: 'Tutor Example', role: 'tutor', status: 'active',
        mustChangePassword: false, credentialVersion: 0,
      };
    },
  };
  const loginUser = createLoginUser({
    userRepository,
    sessionRepository: { create: async () => ({ id: 'session-1' }) },
    passwordHasher: { verify: async () => true, verifyDummy: async () => false },
    accessTokens: { issue: async () => 'access-token' },
    refreshTokens: { create: () => 'refresh-token', hash: () => 'hash' },
    refreshLifetimeMs: 60_000,
    clock: () => now,
  });

  const result = await loginUser({ phoneNumber: '0911111111', password: 'correct', clientType: 'mobile' });

  assert.deepEqual(reactivation, { userId: 'tutor-1', at: now });
  assert.equal(result.user.role, 'tutor');
});

test('refresh validates the stored hash and reuses the existing non-rotating session', async () => {
  const user = {
    id: 'parent-1',
    fullName: 'Parent Example',
    role: 'parent',
    status: 'active',
    mustChangePassword: false,
  };
  let hashSeen;
  let accessTokenCalls = 0;
  const refreshAccessToken = createRefreshAccessToken({
    userRepository: createUserRepository(user),
    sessionRepository: {
      findActiveByTokenHash: async (hash) => {
        hashSeen = hash;
        return { id: 'session-1', userId: 'parent-1', expiresAt: new Date(Date.now() + 60_000) };
      },
      revokeAllForUser: async () => 0,
    },
    accessTokens: { issue: async () => { accessTokenCalls += 1; return 'next-access-token'; } },
    refreshTokens: { hash: (token) => `hash:${token}` },
  });

  const result = await refreshAccessToken({ refreshToken: 'existing-refresh-token' });

  assert.equal(hashSeen, 'hash:existing-refresh-token');
  assert.equal(result.accessToken, 'next-access-token');
  assert.equal(Object.hasOwn(result, 'refreshToken'), false);
  assert.equal(accessTokenCalls, 1);
});

test('refresh rejects suspended and deactivated accounts and revokes their sessions', async () => {
  for (const status of ['suspended', 'deactivated']) {
    let revokedUserId;
    const refreshAccessToken = createRefreshAccessToken({
      userRepository: createUserRepository({
        id: 'restricted-user',
        status,
      }),
      sessionRepository: {
        findActiveByTokenHash: async () => ({
          id: 'session-1',
          userId: 'restricted-user',
          clientType: 'mobile',
          expiresAt: new Date(Date.now() + 60_000),
        }),
        revokeAllForUser: async (userId) => {
          revokedUserId = userId;
          return 1;
        },
      },
      accessTokens: {
        issue: async () => assert.fail('Restricted account received an access token'),
      },
      refreshTokens: { hash: (token) => `hash:${token}` },
    });

    await assert.rejects(
      refreshAccessToken({ refreshToken: 'synthetic-refresh-token', clientType: 'mobile' }),
      (error) => error instanceof AuthError && error.code === 'ACCOUNT_RESTRICTED',
    );
    assert.equal(revokedUserId, 'restricted-user');
  }
});

test('refresh rejects a session created with a superseded credential version', async () => {
  const refreshAccessToken = createRefreshAccessToken({
    userRepository: createUserRepository({
      id: 'parent-1',
      status: 'active',
      credentialVersion: 2,
    }),
    sessionRepository: {
      findActiveByTokenHash: async () => ({
        id: 'session-1',
        userId: 'parent-1',
        credentialVersion: 1,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    },
    accessTokens: { issue: async () => assert.fail('Superseded session received an access token') },
    refreshTokens: { hash: (token) => `hash:${token}` },
  });

  await assert.rejects(
    refreshAccessToken({ refreshToken: 'superseded-refresh-token' }),
    (error) => error instanceof AuthError && error.code === 'INVALID_REFRESH_TOKEN',
  );
});

test('refresh retries a credential-version mismatch once after a concurrent password change', async () => {
  let sessionReads = 0;
  const refreshAccessToken = createRefreshAccessToken({
    userRepository: createUserRepository({
      id: 'parent-1',
      status: 'active',
      credentialVersion: 1,
    }),
    sessionRepository: {
      findActiveByTokenHash: async () => {
        sessionReads += 1;
        return {
          id: 'session-1',
          userId: 'parent-1',
          clientType: 'mobile',
          credentialVersion: sessionReads === 1 ? 0 : 1,
          expiresAt: new Date(Date.now() + 60_000),
        };
      },
    },
    accessTokens: { issue: async () => 'next-access-token' },
    refreshTokens: { hash: (token) => `hash:${token}` },
  });

  const result = await refreshAccessToken({
    refreshToken: 'concurrent-password-change-token',
    clientType: 'mobile',
  });

  assert.equal(result.accessToken, 'next-access-token');
  assert.equal(sessionReads, 2);
});

test('logout revokes only the matching refresh-token session', async () => {
  let hashSeen;
  const logoutUser = createLogoutUser({
    sessionRepository: {
      revokeByTokenHash: async (hash) => {
        hashSeen = hash;
        return 1;
      },
    },
    refreshTokens: { hash: (token) => `hash:${token}` },
  });

  assert.equal(await logoutUser({ refreshToken: 'synthetic-refresh-token' }), 1);
  assert.equal(hashSeen, 'hash:synthetic-refresh-token');
});

test('refresh-token values are random and only a SHA-256 digest is stored', () => {
  const tokenA = createRefreshToken();
  const tokenB = createRefreshToken();

  assert.notEqual(tokenA, tokenB);
  assert.equal(tokenA.includes('.'), false);
  assert.match(hashRefreshToken(tokenA), /^[a-f0-9]{64}$/);
  assert.notEqual(hashRefreshToken(tokenA), tokenA);
  assert.equal(hashRefreshToken(tokenA), hashRefreshToken(tokenA));
});

test('session revocation exposes an auth-owned boundary for password resets and suspensions', async () => {
  let revokedUserId;
  const revokeUserSessions = createRevokeUserSessions({
    sessionRepository: {
      revokeAllForUser: async (userId) => {
        revokedUserId = userId;
        return 3;
      },
    },
  });

  assert.equal(await revokeUserSessions('parent-1'), 3);
  assert.equal(revokedUserId, 'parent-1');
});

test('current-account responses use an explicit allow-list', async () => {
  const getCurrentUser = createGetCurrentUser({
    userRepository: {
      findById: async () => ({
        id: 'parent-1',
        fullName: 'Parent Example',
        phoneNumber: '+251911111111',
        passwordHash: 'sensitive-hash',
        role: 'parent',
        status: 'active',
        mustChangePassword: false,
      }),
    },
  });

  const account = await getCurrentUser('parent-1');

  assert.equal(account.id, 'parent-1');
  assert.equal(account.role, 'parent');
  assert.equal(Object.hasOwn(account, 'phoneNumber'), false);
  assert.equal(Object.hasOwn(account, 'passwordHash'), false);
});

test('password change verifies the current password, updates the hash, and revokes sessions', async () => {
  const updateCalls = [];
  const revokeCalls = [];
  const changeOwnPassword = createChangeOwnPassword({
    userRepository: {
      findPasswordCredentials: async () => ({
        id: 'parent-1',
        passwordHash: 'hash:old-password',
        status: 'active',
        mustChangePassword: true,
        credentialVersion: 0,
      }),
      updatePassword: async (userId, passwordHash) => {
        updateCalls.push({ userId, passwordHash });
        return {
          id: userId,
          passwordHash,
          mustChangePassword: false,
          credentialVersion: 1,
        };
      },
    },
    passwordHasher: {
      verify: async (hash, password) => hash === `hash:${password}`,
      hash: async (password) => `hash:${password}`,
    },
    revokeSessions: async (input) => {
      revokeCalls.push(input);
      return 2;
    },
  });

  const result = await changeOwnPassword({
    userId: 'parent-1',
    currentPassword: 'old-password',
    newPassword: 'new-synthetic-password',
    currentSessionId: 'session-1',
  });

  assert.deepEqual(result, {
    passwordChanged: true,
    mustChangePassword: false,
    revokedSessionCount: 2,
  });
  assert.deepEqual(updateCalls, [{ userId: 'parent-1', passwordHash: 'hash:new-synthetic-password' }]);
  assert.deepEqual(revokeCalls, [{
    userId: 'parent-1',
    currentSessionId: 'session-1',
    credentialVersion: 1,
  }]);
});

test('password replacement and session synchronization receive the same transaction', async () => {
  const transaction = { id: 'transaction-1' };
  let updateOptions;
  let revokeInput;
  const changeOwnPassword = createChangeOwnPassword({
    userRepository: {
      findPasswordCredentials: async () => ({
        id: 'parent-1',
        passwordHash: 'hash:old-password',
        status: 'active',
        credentialVersion: 4,
      }),
      updatePassword: async (userId, passwordHash, options) => {
        updateOptions = { userId, passwordHash, ...options };
        return { id: userId, credentialVersion: 5 };
      },
    },
    passwordHasher: {
      verify: async (hash, password) => hash === `hash:${password}`,
      hash: async () => 'hash:new-password',
    },
    revokeSessions: async (input) => {
      revokeInput = input;
      return 1;
    },
    withTransaction: async (work) => work(transaction),
  });

  await changeOwnPassword({
    userId: 'parent-1',
    currentPassword: 'old-password',
    newPassword: 'new-password',
    currentSessionId: 'session-1',
  });

  assert.deepEqual(updateOptions, {
    userId: 'parent-1',
    passwordHash: 'hash:new-password',
    session: transaction,
    expectedCredentialVersion: 4,
  });
  assert.deepEqual(revokeInput, {
    userId: 'parent-1',
    currentSessionId: 'session-1',
    credentialVersion: 5,
    session: transaction,
  });
});

test('password change rejects an incorrect current password and password reuse', async () => {
  const baseDependencies = {
    userRepository: {
      findPasswordCredentials: async () => ({
        id: 'parent-1',
        passwordHash: 'hash:old-password',
        status: 'active',
      }),
      updatePassword: async () => assert.fail('Password was updated after a rejection'),
    },
    passwordHasher: {
      verify: async (hash, password) => hash === `hash:${password}`,
      hash: async (password) => `hash:${password}`,
    },
    revokeSessions: async () => assert.fail('Sessions were revoked after a rejection'),
  };

  const changeOwnPassword = createChangeOwnPassword(baseDependencies);
  await assert.rejects(
    changeOwnPassword({
      userId: 'parent-1',
      currentPassword: 'wrong-password',
      newPassword: 'new-synthetic-password',
      currentSessionId: 'session-1',
    }),
    (error) => error.code === 'INVALID_CURRENT_PASSWORD',
  );
  await assert.rejects(
    changeOwnPassword({
      userId: 'parent-1',
      currentPassword: 'old-password',
      newPassword: 'old-password',
      currentSessionId: 'session-1',
    }),
    (error) => error.code === 'PASSWORD_REUSE_NOT_ALLOWED',
  );
});
