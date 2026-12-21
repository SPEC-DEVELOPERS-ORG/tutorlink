import assert from 'node:assert/strict';
import test from 'node:test';

import Argon2PasswordHasher from '../../src/modules/auth/infrastructure/security/Argon2PasswordHasher.js';
import JwtAccessTokenService from '../../src/modules/auth/infrastructure/security/JwtAccessTokenService.js';

test('password hashing uses Argon2id and verifies passwords', async () => {
  const passwordHasher = new Argon2PasswordHasher({
    memoryCost: 1_024,
    timeCost: 1,
    parallelism: 1,
  });
  const passwordHash = await passwordHasher.hash('synthetic-password');

  assert.match(passwordHash, /^\$argon2id\$/);
  assert.equal(await passwordHasher.verify(passwordHash, 'synthetic-password'), true);
  assert.equal(await passwordHasher.verify(passwordHash, 'different-synthetic-password'), false);
  await assert.doesNotReject(passwordHasher.verifyDummy('unknown-account-password'));
});

test('access tokens verify their signature and expire at the configured time', async () => {
  let currentTime = new Date('2026-12-20T00:00:00.000Z');
  const accessTokens = new JwtAccessTokenService({
    secret: 'synthetic-test-secret-'.repeat(3),
    expiresIn: '15m',
    clock: () => currentTime,
  });
  const token = await accessTokens.issue({
    userId: 'synthetic-user-id',
    role: 'parent',
    sessionId: 'synthetic-session-id',
    issuedAt: currentTime,
  });

  assert.deepEqual(await accessTokens.verify(token), {
    userId: 'synthetic-user-id',
    role: 'parent',
    sessionId: 'synthetic-session-id',
  });
  await assert.rejects(accessTokens.verify(`${token.slice(0, -1)}x`));

  currentTime = new Date('2026-12-20T00:16:00.000Z');
  await assert.rejects(accessTokens.verify(token), /expired/i);
});

test('access-token service rejects short signing secrets', () => {
  assert.throws(
    () => new JwtAccessTokenService({ secret: 'short-secret' }),
    /at least 32 bytes/,
  );
});
