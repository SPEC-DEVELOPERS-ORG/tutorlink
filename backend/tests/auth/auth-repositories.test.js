import assert from 'node:assert/strict';
import test from 'node:test';

import MongoAuthenticationSessionRepository from '../../src/modules/auth/infrastructure/repositories/MongoAuthenticationSessionRepository.js';
import MongoAuthUserRepository from '../../src/modules/auth/infrastructure/repositories/MongoAuthUserRepository.js';

const userDocument = () => ({
  _id: { toString: () => 'synthetic-user-id' },
  fullName: 'Parent Example',
  phoneNumber: '+251911111111',
  passwordHash: 'synthetic-argon2-hash',
  role: 'parent',
  status: 'active',
  mustChangePassword: true,
  createdAt: new Date('2026-12-20T00:00:00.000Z'),
  updatedAt: new Date('2026-12-20T00:00:00.000Z'),
  async save() {
    this.saved = true;
    return this;
  },
});

test('user repository selects credential fields only for credential lookup', async () => {
  const credentialsDocument = userDocument();
  const publicDocument = userDocument();
  const selections = [];
  const User = {
    findOne(filter) {
      assert.deepEqual(filter, { phoneNumber: '+251911111111' });
      return {
        select(value) {
          selections.push(value);
          return Promise.resolve(credentialsDocument);
        },
      };
    },
    findById(userId) {
      assert.equal(userId, 'synthetic-user-id');
      return Promise.resolve(publicDocument);
    },
  };
  const userRepository = new MongoAuthUserRepository({ User });

  const credentials = await userRepository.findByPhoneNumber('+251911111111');
  const publicUser = await userRepository.findById('synthetic-user-id');

  assert.deepEqual(selections, ['+phoneNumber +passwordHash']);
  assert.equal(credentials.passwordHash, 'synthetic-argon2-hash');
  assert.equal(publicUser.passwordHash, undefined);
  assert.equal(publicUser.phoneNumber, undefined);
});

test('password credential lookup selects only the hash and password update clears the mandatory-change flag', async () => {
  const document = userDocument();
  const selections = [];
  const User = {
    findById() {
      return {
        select(value) {
          selections.push(value);
          return Promise.resolve(document);
        },
      };
    },
  };
  const userRepository = new MongoAuthUserRepository({ User });

  const credentials = await userRepository.findPasswordCredentials('synthetic-user-id');
  assert.equal(credentials.passwordHash, 'synthetic-argon2-hash');
  assert.deepEqual(selections, ['+passwordHash']);

  const updated = await userRepository.updatePassword('synthetic-user-id', 'new-argon2-hash');
  assert.equal(document.passwordHash, 'new-argon2-hash');
  assert.equal(document.mustChangePassword, false);
  assert.equal(document.saved, true);
  assert.equal(updated.passwordHash, undefined);
});

test('session repository queries active, unexpired hashed sessions without returning the hash', async () => {
  const now = new Date('2026-12-20T00:00:00.000Z');
  let query;
  const AuthenticationSession = {
    findOne(value) {
      query = value;
      return Promise.resolve({
        _id: { toString: () => 'synthetic-session-id' },
        userId: { toString: () => 'synthetic-user-id' },
        refreshTokenHash: 'a'.repeat(64),
        clientType: 'mobile',
        expiresAt: new Date('2027-01-19T00:00:00.000Z'),
        revokedAt: null,
      });
    },
  };
  const repository = new MongoAuthenticationSessionRepository({ AuthenticationSession });

  const session = await repository.findActiveByTokenHash('a'.repeat(64), now);

  assert.deepEqual(query, {
    refreshTokenHash: 'a'.repeat(64),
    revokedAt: null,
    expiresAt: { $gt: now },
  });
  assert.equal(Object.hasOwn(session, 'refreshTokenHash'), false);
});

test('session repository can revoke one, every, or all-other session records', async () => {
  const updates = [];
  const AuthenticationSession = {
    async updateOne(filter, update) {
      updates.push({ filter, update });
      return { modifiedCount: 1 };
    },
    async updateMany(filter, update) {
      updates.push({ filter, update });
      return { modifiedCount: 2 };
    },
  };
  const repository = new MongoAuthenticationSessionRepository({ AuthenticationSession });
  const revokedAt = new Date('2026-12-20T00:00:00.000Z');

  assert.equal(await repository.revokeByTokenHash('a'.repeat(64), revokedAt), 1);
  assert.equal(await repository.revokeAllForUser('synthetic-user-id', revokedAt), 2);
  assert.equal(
    await repository.revokeOthersForUser('synthetic-user-id', 'synthetic-session-id', revokedAt),
    2,
  );
  assert.equal(updates[0].filter.refreshTokenHash, 'a'.repeat(64));
  assert.equal(updates[1].filter.userId, 'synthetic-user-id');
  assert.deepEqual(updates[2].filter._id, { $ne: 'synthetic-session-id' });
  assert.equal(updates[2].update.$set.revokedAt, revokedAt);
});
