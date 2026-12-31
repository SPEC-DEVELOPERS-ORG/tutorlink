import assert from 'node:assert/strict';
import express from 'express';
import test from 'node:test';

import createAdminAccountManagementService from '../../src/modules/administration/application/adminAccountManagementService.js';
import createAdminAccountRoutes from '../../src/modules/administration/presentation/adminAccountRoutes.js';
import createAdminAccountController from '../../src/modules/administration/presentation/adminAccountController.js';
import { accountId, listFilters, statusBody } from '../../src/modules/administration/presentation/adminAccountValidation.js';
import AdministrationError from '../../src/modules/administration/domain/AdministrationError.js';
import { handleAppError } from '../../src/app.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';

const actorUserId = '507f1f77bcf86cd799439011';
const targetUserId = '507f1f77bcf86cd799439012';
const updatedAt = new Date('2026-12-20T00:00:00.000Z');

function createService(overrides = {}) {
  const calls = { warnings: [], audits: [], accountChanges: [], notifications: [] };
  const accounts = {
    async listAccounts(filters) {
      calls.listFilters = filters;
      return { items: [{ id: targetUserId, fullName: 'Tutor Example' }], total: 1 };
    },
    async getAccount(userId) {
      return {
        id: userId,
        role: 'tutor',
        status: 'active',
        updatedAt,
      };
    },
    async changeStatus(input) {
      calls.accountChanges.push(input);
      return { id: input.userId, role: 'tutor', status: input.status };
    },
    ...overrides.accounts,
  };
  const AccountWarning = {
    async create(documents, options) {
      calls.warnings.push({ documents, options });
      return [{ toObject: () => ({ ...documents[0], id: 'warning-1' }) }];
    },
    find() {
      return {
        sort() { return this; },
        limit() { return this; },
        lean() { return this; },
        async exec() { return [{ _id: 'warning-1', reason: 'Repeatedly missed a scheduled session.' }]; },
      };
    },
  };
  const AuditLog = {
    async create(documents, options) {
      calls.audits.push({ documents, options });
    },
  };
  const withTransaction = async (handler) => handler({ id: 'transaction-1' });
  const service = createAdminAccountManagementService({
    accounts,
    AccountWarning,
    AuditLog,
    notifications: overrides.notifications ?? {
      async createBestEffort(notification) { calls.notifications.push(notification); },
    },
    withTransaction,
  });
  return { service, calls };
}

test('admin user listing delegates bounded pagination and reports metadata', async () => {
  const { service, calls } = createService();
  const result = await service.listUsers({
    role: 'tutor',
    status: 'active',
    query: 'Example',
    page: 2,
    limit: 10,
  });

  assert.deepEqual(calls.listFilters, {
    role: 'tutor',
    status: 'active',
    query: 'Example',
    skip: 10,
    limit: 10,
  });
  assert.equal(result.page, 2);
  assert.equal(result.total, 1);
});

test('warning creation stores the warning and audit record in one transaction', async () => {
  const { service, calls } = createService();
  const warning = await service.issueWarning({
    actorUserId,
    userId: targetUserId,
    reason: 'Repeatedly missed a scheduled session.',
  });

  assert.equal(warning.id, 'warning-1');
  assert.equal(Object.hasOwn(warning, '_id'), false);
  assert.equal(calls.warnings[0].options.session.id, 'transaction-1');
  assert.equal(calls.audits[0].options.session.id, 'transaction-1');
  assert.equal(calls.audits[0].documents[0].action, 'ACCOUNT_WARNING_ISSUED');
  assert.equal(calls.audits[0].documents[0].targetId, targetUserId);
  assert.equal(calls.notifications[0].userId, targetUserId);
  assert.equal(calls.notifications[0].eventType, 'WarningIssued');
  assert.equal(calls.notifications[0].deduplicationKey, 'warning:warning-1:issued');
});

test('warning history uses the same public id field as warning creation', async () => {
  const { service } = createService();
  const warnings = await service.getWarnings(targetUserId);
  assert.equal(warnings[0].id, 'warning-1');
  assert.equal(Object.hasOwn(warnings[0], '_id'), false);
});

test('administrators cannot warn themselves or another administrator', async () => {
  const self = createService();
  await assert.rejects(
    self.service.issueWarning({ actorUserId, userId: actorUserId, reason: 'Reason.' }),
    { statusCode: 403 },
  );

  const anotherAdmin = createService({
    accounts: { async getAccount(userId) { return { id: userId, role: 'administrator' }; } },
  });
  await assert.rejects(
    anotherAdmin.service.issueWarning({ actorUserId, userId: targetUserId, reason: 'Reason.' }),
    { statusCode: 403 },
  );
  assert.equal(anotherAdmin.calls.warnings.length, 0);
});

test('status changes call Auth and audit within the same transaction', async () => {
  const { service, calls } = createService();
  await service.changeUserStatus({
    actorUserId,
    userId: targetUserId,
    status: 'suspended',
    reason: 'Repeated safety violations.',
    suspendedUntil: new Date('2027-01-01T00:00:00.000Z'),
    expectedUpdatedAt: updatedAt,
  });

  assert.equal(calls.accountChanges[0].session.id, 'transaction-1');
  assert.equal(calls.audits[0].options.session.id, 'transaction-1');
  assert.equal(calls.audits[0].documents[0].action, 'ACCOUNT_STATUS_CHANGED:suspended');
  assert.equal(calls.audits[0].documents[0].reason, 'Repeated safety violations.');
  assert.equal(calls.notifications[0].eventType, 'AccountSuspended');
  assert.match(calls.notifications[0].deduplicationKey, /^account-status:.+:suspended$/);
  assert.equal(calls.notifications[0].userId, targetUserId);
  assert.equal(calls.notifications[0].relatedResourceId, targetUserId);
  assert.equal(calls.notifications[0].relatedResourceType, 'user');
  assert.equal(calls.notifications[0].deduplicationKey, `account-status:${calls.audits[0].documents[0].correlationId}:suspended`);
});

test('account reactivation records the supplied reason in the audit entry', async () => {
  const { service, calls } = createService();
  await service.changeUserStatus({
    actorUserId,
    userId: targetUserId,
    status: 'active',
    reason: ' Reviewed and cleared. ',
    expectedUpdatedAt: updatedAt,
  });

  assert.equal(calls.accountChanges[0].reason, ' Reviewed and cleared. ');
  assert.equal(calls.audits[0].documents[0].action, 'ACCOUNT_STATUS_CHANGED:active');
  assert.equal(calls.audits[0].documents[0].reason, 'Reviewed and cleared.');
  assert.equal(calls.notifications.length, 0);
});

test('notification failure does not undo a committed account warning', async () => {
  const calls = { notifications: 0 };
  const { service, calls: serviceCalls } = createService({
    notifications: {
      async createBestEffort() {
        calls.notifications += 1;
        return null;
      },
    },
  });
  const warning = await service.issueWarning({
    actorUserId,
    userId: targetUserId,
    reason: 'Repeatedly missed a scheduled session.',
  });
  assert.equal(warning.id, 'warning-1');
  assert.equal(calls.notifications, 1);
  assert.equal(serviceCalls.audits.length, 1);
});

test('admin routes require administrator authorization', async (context) => {
  const controller = createAdminAccountController({
    service: { async listUsers() { return { items: [], total: 0, page: 1, limit: 25 }; } },
  });
  const app = express();
  app.use('/api/v1/admin', createAdminAccountRoutes({
    controller,
    authenticate: () => (request, response, next) => {
      const role = request.get('x-test-role');
      if (role) request.auth = { userId: actorUserId, role };
      return next();
    },
    authorizeRoles,
  }));
  app.use(handleAppError);
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));

  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/admin/users`;
  const denied = await fetch(baseUrl, { headers: { 'x-test-role': 'parent' } });
  const allowed = await fetch(baseUrl, { headers: { 'x-test-role': 'administrator' } });

  assert.equal(denied.status, 403);
  assert.equal(allowed.status, 200);
});

test('admin account inputs reject invalid IDs, filters, and unsupported status fields', () => {
  assert.throws(() => accountId('not-an-object-id'), { statusCode: 400 });
  assert.throws(() => listFilters({ page: '0' }), { statusCode: 400 });
  assert.throws(() => listFilters({ limit: '101' }), { statusCode: 400 });
  assert.throws(() => statusBody({ status: 'active', expectedUpdatedAt: updatedAt.toISOString(), role: 'admin' }), {
    statusCode: 400,
  });
});

test('administration errors preserve their HTTP status and safe response fields', () => {
  const error = new AdministrationError({ code: 'FORBIDDEN', message: 'Not allowed.', statusCode: 403 });
  let statusCode;
  let body;
  const response = {
    headersSent: false,
    status(value) { statusCode = value; return this; },
    json(value) { body = value; return this; },
  };
  handleAppError(error, {}, response, () => assert.fail('next should not be called'));

  assert.equal(statusCode, 403);
  assert.deepEqual(body, { success: false, code: 'FORBIDDEN', message: 'Not allowed.' });
});
