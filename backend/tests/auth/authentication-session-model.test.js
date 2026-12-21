import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';

import AuthenticationSession from '../../src/modules/auth/infrastructure/models/AuthenticationSession.js';

const validSession = () =>
  new AuthenticationSession({
    userId: new mongoose.Types.ObjectId(),
    refreshTokenHash: 'a'.repeat(64),
    credentialVersion: 2,
    clientType: 'mobile',
    expiresAt: new Date(Date.now() + 60_000),
  });

test('authentication sessions require a hashed token, client type, user, and expiry', async () => {
  await assert.doesNotReject(validSession().validate());

  const incomplete = new AuthenticationSession({});
  await assert.rejects(incomplete.validate(), mongoose.Error.ValidationError);
});

test('authentication sessions accept only the documented client types and SHA-256 hash shape', async () => {
  const invalidClient = validSession();
  invalidClient.clientType = 'unknown';
  await assert.rejects(invalidClient.validate(), mongoose.Error.ValidationError);

  const invalidHash = validSession();
  invalidHash.refreshTokenHash = 'plaintext-refresh-token';
  await assert.rejects(invalidHash.validate(), mongoose.Error.ValidationError);
});

test('authentication sessions default credential versions to zero', () => {
  assert.equal(new AuthenticationSession({}).credentialVersion, 0);
});

test('authentication session serialization never exposes the refresh-token hash', () => {
  const json = validSession().toJSON();
  assert.equal(Object.hasOwn(json, 'refreshTokenHash'), false);
});

test('authentication sessions enforce a unique refresh-token hash index', () => {
  assert.equal(
    AuthenticationSession.schema.indexes().some(
      ([fields, options]) =>
        fields.refreshTokenHash === 1 && options.unique === true,
    ),
    true,
  );
});
