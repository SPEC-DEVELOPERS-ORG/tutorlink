import assert from 'node:assert/strict';
import express from 'express';
import test from 'node:test';

import createAdminReportQueryService from '../../src/modules/administration/application/adminReportQueryService.js';
import createAdminReportController from '../../src/modules/administration/presentation/adminReportController.js';
import createAdminReportRoutes from '../../src/modules/administration/presentation/adminReportRoutes.js';
import {
  reportDecisionBody,
  reportListFilters,
} from '../../src/modules/administration/presentation/adminReportValidation.js';
import AdministrationError from '../../src/modules/administration/domain/AdministrationError.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';
import { handleAppError } from '../../src/app.js';

const reportId = '507f1f77bcf86cd799439099';
const targetId = '507f1f77bcf86cd799439012';

function setup() {
  const calls = {};
  const Report = {
    find(filter) {
      calls.filter = filter;
      return {
        select(fields) { calls.select = fields; return this; },
        sort(sort) { calls.sort = sort; return this; },
        skip(skip) { calls.skip = skip; return this; },
        limit(limit) { calls.limit = limit; return this; },
        lean() { return this; },
        async exec() {
          return [{
            _id: reportId,
            targetType: 'user',
            targetId,
            reasonCategory: 'safety_concern',
            handlingLevel: 2,
            immediateChildSafetyRisk: false,
            status: 'Open',
            createdAt: new Date('2026-12-01T00:00:00.000Z'),
            reporterUserId: 'private-reporter-id',
            documentPreservationStatus: 'PartialFailure',
            documentPreservationFailure: {
              reason: 'RETENTION_DELETION_IN_PROGRESS',
              occurredAt: new Date('2026-12-01T00:00:00.000Z'),
              followUpRequired: true,
              fencedDocumentIds: ['507f1f77bcf86cd799439015'],
              crossedDeletionBoundaryDocuments: [{
                documentId: '507f1f77bcf86cd799439016',
                storageState: 'CleanupPending',
                cleanupJobStatus: 'NeedsReview',
                cleanupOutcome: 'RequiresReconciliation',
                storageKey: 'private-storage-key',
              }],
            },
          }];
        },
      };
    },
    countDocuments(filter) {
      calls.countFilter = filter;
      return { async exec() { return 9; } };
    },
  };
  const service = createAdminReportQueryService({ Report });
  return { calls, service };
}

test('administrator report listing filters, prioritizes, paginates, and returns safe DTOs', async () => {
  const { calls, service } = setup();
  const result = await service.listReports({ page: 2, limit: 5, status: 'Open', handlingLevel: 3 });

  assert.deepEqual(calls.filter, { status: 'Open', handlingLevel: 3 });
  assert.deepEqual(calls.countFilter, calls.filter);
  assert.equal(calls.select, '-reporterUserId');
  assert.deepEqual(calls.sort, { handlingLevel: -1, createdAt: 1, _id: 1 });
  assert.equal(calls.skip, 5);
  assert.equal(calls.limit, 5);
  assert.equal(result.total, 9);
  assert.equal(result.page, 2);
  assert.equal(result.limit, 5);
  assert.equal(result.items[0].id, reportId);
  assert.equal(result.items[0].targetId, targetId);
  assert.equal(Object.hasOwn(result.items[0], 'reporterUserId'), false);
  assert.equal(Object.hasOwn(result.items[0], '_id'), false);
  assert.equal(result.items[0].documentPreservationStatus, 'PartialFailure');
  assert.equal(result.items[0].documentPreservationFailure.followUpRequired, true);
  assert.deepEqual(result.items[0].documentPreservationFailure.fencedDocumentIds, ['507f1f77bcf86cd799439015']);
  assert.equal(result.items[0].documentPreservationFailure.crossedDeletionBoundaryDocuments[0].documentId, '507f1f77bcf86cd799439016');
  assert.equal(JSON.stringify(result).includes('storageKey'), false);
});

test('report listing filters use bounded pages and reject unsupported values', () => {
  assert.deepEqual(reportListFilters({ status: 'Open', handlingLevel: '3', targetType: 'review' }), {
    page: 1,
    limit: 25,
    status: 'Open',
    handlingLevel: 3,
    targetType: 'review',
  });
  for (const query of [
    { page: '0' },
    { limit: '101' },
    { status: 'Unknown' },
    { handlingLevel: '4' },
    { targetType: 'tutor' },
    { reporterUserId: '507f1f77bcf86cd799439011' },
  ]) {
    assert.throws(() => reportListFilters(query), AdministrationError, JSON.stringify(query));
  }
});

test('report decision validation requires a supported status and reason', () => {
  assert.deepEqual(reportDecisionBody({ status: 'Resolved', reason: 'Reviewed evidence.' }), {
    status: 'Resolved',
    reason: 'Reviewed evidence.',
  });
  for (const body of [
    undefined,
    [],
    { status: 'Open', reason: 'Try again.' },
    { status: 'Dismissed', reason: ' ' },
    { status: 'Resolved', reason: 'ok', resolvedBy: targetId },
  ]) {
    assert.throws(() => reportDecisionBody(body), AdministrationError);
  }
});

function decisionSetup({ handlingLevel = 2, initialStatus = 'Open' } = {}) {
  const session = { id: 'admin-report-session' };
  const calls = { transactionSession: undefined, reportSession: undefined, savedSession: undefined, audit: undefined };
  const report = {
    _id: reportId,
    targetType: 'user',
    targetId,
    reasonCategory: 'safety_concern',
    handlingLevel,
    reporterUserId: '507f1f77bcf86cd799439077',
    status: initialStatus,
    async save({ session: saveSession }) { calls.savedSession = saveSession; },
    toObject() { return { ...this }; },
  };
  const Report = {
    findById(id) {
      assert.equal(id, reportId);
      return {
        select(fields) {
          calls.reportSelect = fields;
          return this;
        },
        session(querySession) {
          calls.reportSession = querySession;
          return this;
        },
        async exec() { return report; },
      };
    },
  };
  const AuditLog = {
    async create([entry], options) { calls.audit = { entry, session: options.session }; },
  };
  const reportOutcomeNotifications = {
    async create(notification, options) {
      calls.notification = { notification, session: options.session };
    },
  };
  const service = createAdminReportQueryService({
    Report,
    AuditLog,
    reportOutcomeNotifications,
    withTransaction: async (callback) => {
      calls.transactionSession = session;
      return callback(session);
    },
  });

  return { session, calls, report, service };
}

test('report handling saves the decision and audit record in one transaction', async () => {
  const { session, calls, report, service } = decisionSetup();
  const result = await service.handleReport({
    actorUserId: targetId,
    reportId,
    status: 'Resolved',
    reason: 'Evidence reviewed and action completed.',
  });

  assert.equal(report.status, 'Resolved');
  assert.equal(report.resolvedBy, targetId);
  assert.equal(report.resolutionNote, 'Evidence reviewed and action completed.');
  assert.equal(calls.reportSession, session);
  assert.equal(calls.reportSelect, '+reporterUserId');
  assert.equal(calls.savedSession, session);
  assert.equal(calls.audit.session, session);
  assert.equal(calls.audit.entry.actorUserId, targetId);
  assert.equal(calls.audit.entry.reason, report.resolutionNote);
  assert.equal(calls.audit.entry.targetType, 'Report');
  assert.equal(calls.audit.entry.targetId, reportId);
  assert.equal(calls.notification.session, session);
  assert.equal(calls.notification.notification.userId, report.reporterUserId);
  assert.equal(calls.notification.notification.eventType, 'ReportOutcome');
  assert.equal(calls.notification.notification.relatedResourceId, reportId);
  assert.equal(calls.notification.notification.deduplicationKey, `report:${reportId}:outcome:Resolved`);
  assert.equal(result.status, 'Resolved');
  assert.equal(Object.hasOwn(result, 'reporterUserId'), false);
});

test('reporter notifications are limited to final decisions on level 2 reports', async (context) => {
  for (const { handlingLevel, status, action, notify } of [
    { handlingLevel: 1, status: 'Resolved', action: 'RESOLVED', notify: false },
    { handlingLevel: 2, status: 'Under Review', action: 'UNDER_REVIEW', notify: false },
    { handlingLevel: 2, status: 'Dismissed', action: 'DISMISSED', notify: true },
    { handlingLevel: 3, status: 'Dismissed', action: 'DISMISSED', notify: false },
  ]) {
    await context.test(`level ${handlingLevel}: ${status}`, async () => {
      const initialStatus = status === 'Under Review' ? 'Open' : 'Under Review';
      const { session, calls, report, service } = decisionSetup({ handlingLevel, initialStatus });
      const result = await service.handleReport({
        actorUserId: targetId, reportId, status, reason: '  Evidence reviewed.  ',
      });

      assert.equal(result.status, status);
      assert.equal(result.resolvedBy, status === 'Under Review' ? undefined : targetId);
      assert.equal(result.resolutionNote, 'Evidence reviewed.');
      assert.equal(calls.audit.entry.action, `REPORT_STATUS_CHANGED:${action}`);
      if (notify) {
        assert.deepEqual(calls.notification, {
          session,
          notification: {
            userId: report.reporterUserId,
            eventType: 'ReportOutcome',
            message: 'Your safety report was dismissed.',
            relatedResourceType: 'report',
            relatedResourceId: reportId,
            deduplicationKey: `report:${reportId}:outcome:Dismissed`,
          },
        });
      } else {
        assert.equal(calls.notification, undefined);
      }
    });
  }
});

test('report handling rejects invalid IDs and closed reports', async () => {
  const closedReport = {
    _id: reportId,
    status: 'Dismissed',
    save() { throw new Error('A closed report must not be saved.'); },
    toObject() { return this; },
  };
  const service = createAdminReportQueryService({
    Report: {
      findById() {
        return {
          select() { return this; },
          session() { return this; },
          async exec() { return closedReport; },
        };
      },
    },
    AuditLog: { create() { throw new Error('A closed report must not be audited as changed.'); } },
    withTransaction: async (callback) => callback({ id: 'session' }),
  });

  await assert.rejects(service.handleReport({
    actorUserId: targetId,
    reportId: 'invalid',
    status: 'Resolved',
    reason: 'Reason.',
  }), AdministrationError);
  await assert.rejects(service.handleReport({
    actorUserId: targetId,
    reportId,
    status: 'Resolved',
    reason: 'Reason.',
  }), (error) => error instanceof AdministrationError && error.statusCode === 409);
});

test('dashboard statistics return aggregate user, approved tutor, and request counts', async () => {
  const calls = [];
  const model = (name, count) => ({
    countDocuments(filter) {
      calls.push({ name, filter });
      return { async exec() { return count; } };
    },
  });
  const service = createAdminReportQueryService({
    Report: {},
    statistics: {
      countUsers: async () => model('users', 12).countDocuments({}).exec(),
      countApprovedTutors: async () => model('tutors', 4).countDocuments({ approvalStatus: 'Approved' }).exec(),
      countRequests: async () => model('requests', 9).countDocuments({}).exec(),
    },
  });

  assert.deepEqual(await service.getStatistics(), {
    totalUsers: 12,
    approvedTutors: 4,
    tutoringRequests: 9,
  });
  assert.deepEqual(calls, [
    { name: 'users', filter: {} },
    { name: 'tutors', filter: { approvalStatus: 'Approved' } },
    { name: 'requests', filter: {} },
  ]);
});

test('report listing route requires administrator authorization', async (context) => {
  const calls = { list: 0, stats: 0, handle: 0 };
  const controller = createAdminReportController({
    service: {
      async listReports() {
        calls.list += 1;
        return { items: [], total: 0, page: 1, limit: 25 };
      },
      async getStatistics() {
        calls.stats += 1;
        return { totalUsers: 1, approvedTutors: 2, tutoringRequests: 3 };
      },
      async handleReport(input) {
        calls.handle += 1;
        assert.deepEqual(input, {
          actorUserId: '507f1f77bcf86cd799439011',
          reportId,
          status: 'Resolved',
          reason: 'Reviewed.',
        });
        return { id: reportId, status: 'Resolved' };
      },
    },
  });
  const app = express();
  app.use(express.json());
  app.use('/api/v1/admin', createAdminReportRoutes({
    controller,
    authenticate: () => (request, response, next) => {
      const role = request.get('x-test-role');
      if (role) request.auth = { userId: '507f1f77bcf86cd799439011', role };
      return next();
    },
    authorizeRoles,
  }));
  app.use(handleAppError);
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));

  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/admin/reports`;
  const denied = await fetch(url, { headers: { 'x-test-role': 'parent' } });
  const allowed = await fetch(url, { headers: { 'x-test-role': 'administrator' } });
  const deniedStats = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/admin/statistics`, {
    headers: { 'x-test-role': 'parent' },
  });
  const allowedStats = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/admin/statistics`, {
    headers: { 'x-test-role': 'administrator' },
  });
  const deniedDecision = await fetch(`${url}/${reportId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-test-role': 'parent' },
    body: JSON.stringify({ status: 'Resolved', reason: 'Reviewed.' }),
  });

  assert.equal(denied.status, 403);
  assert.equal(allowed.status, 200);
  assert.equal(deniedStats.status, 403);
  assert.equal(allowedStats.status, 200);
  assert.equal(deniedDecision.status, 403);
  assert.deepEqual(calls, { list: 1, stats: 1, handle: 0 });

  const allowedDecision = await fetch(`${url}/${reportId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-test-role': 'administrator' },
    body: JSON.stringify({ status: 'Resolved', reason: '  Reviewed.  ' }),
  });
  assert.equal(allowedDecision.status, 200);
  assert.deepEqual(await allowedDecision.json(), {
    success: true,
    data: { id: reportId, status: 'Resolved' },
  });
  assert.equal(calls.handle, 1);
});
