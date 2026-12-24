import assert from 'node:assert/strict';
import test from 'node:test';

import createManageAdministrativeAccounts from '../../src/modules/auth/application/use-cases/manageAdministrativeAccounts.js';

const actorUserId = '507f1f77bcf86cd799439011';
const targetUserId = '507f1f77bcf86cd799439012';
const updatedAt = new Date('2026-12-20T00:00:00.000Z');

function createAccounts({ role = 'tutor', status = 'active' } = {}) {
  const calls = { changes: [], revocations: [] };
  const userRepository = {
    async countUsers() { return 23; },
    async findForAdministration(userId) {
      return {
        id: userId,
        role,
        status,
        updatedAt,
      };
    },
    async changeAccountStatus(userId, input, options) {
      calls.changes.push({ userId, input, options });
      return { id: userId, role, status: input.status };
    },
  };
  const revokeUserSessions = async (userId, options) => {
    calls.revocations.push({ userId, options });
  };
  return {
    calls,
    service: createManageAdministrativeAccounts({
      userRepository,
      revokeUserSessions,
      clock: () => updatedAt,
    }),
  };
}

test('administrative account service exposes a user count for aggregate statistics', async () => {
  const { service } = createAccounts();
  assert.equal(await service.countUsers(), 23);
});

test('suspension updates account status and revokes sessions in the shared transaction', async () => {
  const { service, calls } = createAccounts();
  const session = { id: 'transaction-1' };
  const suspendedUntil = new Date('2027-01-01T00:00:00.000Z');

  const updated = await service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'suspended',
    reason: 'Repeated safety violations.',
    suspendedUntil,
    expectedUpdatedAt: updatedAt,
    session,
  });

  assert.equal(updated.status, 'suspended');
  assert.equal(calls.changes[0].options.session, session);
  assert.equal(calls.changes[0].input.suspensionReason, 'Repeated safety violations.');
  assert.equal(calls.changes[0].input.suspendedUntil, suspendedUntil);
  assert.equal(calls.revocations[0].userId, targetUserId);
  assert.equal(calls.revocations[0].options.session, session);
});

test('reactivation requires a non-empty reason', async () => {
  const { service, calls } = createAccounts({ status: 'suspended' });

  await assert.rejects(service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'active',
    expectedUpdatedAt: updatedAt,
  }), { code: 'INVALID_ACCOUNT_STATUS' });
  assert.equal(calls.changes.length, 0);
});

test('reactivation accepts a reason', async () => {
  const { service, calls } = createAccounts({ status: 'suspended' });

  const updated = await service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'active',
    reason: 'Reviewed and cleared.',
    expectedUpdatedAt: updatedAt,
  });

  assert.equal(updated.status, 'active');
  assert.equal(calls.changes.length, 1);
  assert.equal(calls.revocations.length, 0);
});

test('status changes reject self-administration and administrator targets', async () => {
  const self = createAccounts();
  await assert.rejects(self.service.changeStatus({
    actorUserId,
    userId: actorUserId,
    status: 'suspended',
    reason: 'Reason.',
    expectedUpdatedAt: updatedAt,
  }), { code: 'FORBIDDEN' });

  const administrator = createAccounts({ role: 'administrator' });
  await assert.rejects(administrator.service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'deactivated',
    reason: 'Account closure request.',
    expectedUpdatedAt: updatedAt,
  }), { code: 'FORBIDDEN' });
});

test('deactivated accounts cannot be reactivated through account management', async () => {
  const { service, calls } = createAccounts({ status: 'deactivated' });

  await assert.rejects(service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'active',
    reason: 'Account closure is final.',
    expectedUpdatedAt: updatedAt,
  }), { code: 'ACCOUNT_STATUS_CONFLICT' });
  assert.equal(calls.changes.length, 0);
});

test('suspension end time must be in the future and only applies to suspension', async () => {
  const { service, calls } = createAccounts();

  await assert.rejects(service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'suspended',
    reason: 'Reason.',
    suspendedUntil: new Date('2026-12-19T00:00:00.000Z'),
    expectedUpdatedAt: updatedAt,
  }), { code: 'INVALID_ACCOUNT_STATUS' });
  assert.equal(calls.changes.length, 0);
});

test('deactivation also revokes active sessions', async () => {
  const { service, calls } = createAccounts();
  const session = { id: 'transaction-2' };

  await service.changeStatus({
    actorUserId,
    userId: targetUserId,
    status: 'deactivated',
    reason: 'Account closure request.',
    expectedUpdatedAt: updatedAt,
    session,
  });

  assert.equal(calls.revocations.length, 1);
  assert.equal(calls.revocations[0].options.session, session);
});
