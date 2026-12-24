import assert from 'node:assert/strict';
import test from 'node:test';

import MongoAuthUserRepository from '../../src/modules/auth/infrastructure/repositories/MongoAuthUserRepository.js';
import MongoAuthenticationSessionRepository from '../../src/modules/auth/infrastructure/repositories/MongoAuthenticationSessionRepository.js';

const userId = '507f1f77bcf86cd799439012';
const createdAt = new Date('2026-11-20T00:00:00.000Z');
const updatedAt = new Date('2026-12-20T00:00:00.000Z');

function document(overrides = {}) {
  return {
    _id: { toString: () => userId },
    fullName: 'Tutor Example',
    phoneNumber: '+251911111111',
    passwordHash: 'private-hash',
    credentialVersion: 7,
    role: 'tutor',
    status: 'suspended',
    suspensionReason: 'Repeated safety violations.',
    suspendedUntil: new Date('2027-01-01T00:00:00.000Z'),
    createdAt,
    updatedAt,
    async save(options) {
      this.saveOptions = options;
      return this;
    },
    ...overrides,
  };
}

test('administrative list uses safe fields, stable pagination, and escaped name search', async () => {
  const resultDocument = document();
  let filter;
  let sort;
  let skip;
  let limit;
  const User = {
    find(value) {
      filter = value;
      return {
        sort(value) { sort = value; return this; },
        skip(value) { skip = value; return this; },
        limit(value) { limit = value; return this; },
        lean() { return this; },
        exec: async () => [resultDocument],
      };
    },
    countDocuments(value) {
      assert.equal(value, filter);
      return { exec: async () => 13 };
    },
  };
  const repository = new MongoAuthUserRepository({ User });

  const result = await repository.listForAdministration({
    role: 'tutor',
    status: 'suspended',
    query: 'Example.*',
    skip: 20,
    limit: 10,
  });

  assert.deepEqual(filter, {
    role: 'tutor',
    status: 'suspended',
    fullName: { $regex: 'Example\\.\\*', $options: 'i' },
  });
  assert.deepEqual(sort, { createdAt: -1, _id: -1 });
  assert.equal(skip, 20);
  assert.equal(limit, 10);
  assert.equal(result.total, 13);
  assert.equal(result.items[0].suspensionReason, 'Repeated safety violations.');
  assert.equal(Object.hasOwn(result.items[0], 'phoneNumber'), false);
  assert.equal(Object.hasOwn(result.items[0], 'passwordHash'), false);
  assert.equal(Object.hasOwn(result.items[0], 'credentialVersion'), false);
});

test('administrative user count returns the aggregate user count only', async () => {
  let filter;
  const repository = new MongoAuthUserRepository({
    User: {
      countDocuments(value) {
        filter = value;
        return { exec: async () => 23 };
      },
    },
  });

  assert.equal(await repository.countUsers(), 23);
  assert.deepEqual(filter, {});
});

test('status update checks the expected update time and saves with its transaction session', async () => {
  const account = document({});
  let selectedFilter;
  const User = {
    findOne(filter) {
      selectedFilter = filter;
      return {
        session(value) {
          assert.equal(value.id, 'transaction-1');
          return Promise.resolve(account);
        },
      };
    },
  };
  const repository = new MongoAuthUserRepository({ User });
  const updated = await repository.changeAccountStatus(
    userId,
    {
      status: 'active',
      expectedUpdatedAt: updatedAt,
    },
    { session: { id: 'transaction-1' } },
  );

  assert.deepEqual(selectedFilter, { _id: userId, role: { $ne: 'administrator' } });
  assert.equal(account.status, 'active');
  assert.equal(account.suspensionReason, undefined);
  assert.equal(account.suspendedUntil, undefined);
  assert.deepEqual(account.saveOptions, { session: { id: 'transaction-1' } });
  assert.equal(updated.status, 'active');
});

test('session revocation accepts the account status transaction session', async () => {
  let updateOptions;
  const AuthenticationSession = {
    async updateMany(filter, update, options) {
      assert.deepEqual(filter, { userId, revokedAt: null });
      assert.deepEqual(update, { $set: { revokedAt: updatedAt } });
      updateOptions = options;
      return { modifiedCount: 2 };
    },
  };
  const repository = new MongoAuthenticationSessionRepository({ AuthenticationSession });
  const session = { id: 'transaction-1' };

  assert.equal(await repository.revokeAllForUser(userId, updatedAt, { session }), 2);
  assert.equal(updateOptions.session, session);
});
