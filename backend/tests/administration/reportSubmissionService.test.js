import assert from 'node:assert/strict';
import test from 'node:test';

import createReportSubmissionService from '../../src/modules/administration/application/reportSubmissionService.js';

const reporterUserId = '507f1f77bcf86cd799439011';
const targetId = '507f1f77bcf86cd799439012';

function setup({ reportError, auditError, holdError, holdResult, recoveryError, recoveryResult } = {}) {
  const calls = {
    reportWrites: [], auditWrites: [], holdCalls: [], recoveryCalls: [], targetCalls: [],
    transactionCalls: 0, committed: 0, rolledBack: 0,
  };
  const Report = {
    async create(documents, options) {
      calls.reportWrites.push({ documents, options });
      if (reportError) throw reportError;
      return [{
        _id: '507f1f77bcf86cd799439099',
        ...documents[0],
        status: 'Open',
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        toObject: () => ({ id: '507f1f77bcf86cd799439099', ...documents[0] }),
      }];
    },
  };
  const AuditLog = {
    async create(documents, options) {
      calls.auditWrites.push({ documents, options });
      if (auditError) throw auditError;
    },
  };
  const withTransaction = async (work) => {
    calls.transactionCalls += 1;
    const session = { id: `session-${calls.transactionCalls}` };
    try {
      const result = await work(session);
      calls.committed += 1;
      return result;
    } catch (error) {
      calls.rolledBack += 1;
      throw error;
    }
  };
  const service = createReportSubmissionService({
    Report,
    AuditLog,
    accounts: { getAccount: async (userId, options) => { calls.targetCalls.push({ userId, ...options }); return {}; } },
    reviewReportTargets: {
      validateReportTarget: async (input) => { calls.targetCalls.push(input); return { reviewId: input.reviewId }; },
    },
    documentService: {
      placeReportRetentionHold: async (input) => {
        calls.holdCalls.push(input);
        if (holdError) throw holdError;
        return holdResult ?? { outcome: 'Held', tutorId: targetId, fencedDocumentIds: [] };
      },
      recoverReportRetentionHold: async (input) => {
        calls.recoveryCalls.push(input);
        if (recoveryError) throw recoveryError;
        return recoveryResult ?? {
          outcome: 'Partial',
          tutorId: targetId,
          fencedDocumentIds: ['507f1f77bcf86cd799439013'],
          crossedDeletionBoundaryDocuments: [{
            documentId: '507f1f77bcf86cd799439014',
            storageState: 'Deleted',
            cleanupJobStatus: 'NotAvailable',
            cleanupOutcome: 'Deleted',
          }],
        };
      },
    },
    withTransaction,
  });
  return { service, calls };
}

function request(body = {}) {
  return {
    reporterUserId,
    body: {
      targetType: 'user',
      targetId,
      reasonCategory: 'safety_concern',
      ...body,
    },
  };
}

test('creates a report and audit record in one transaction with server-derived fields', async () => {
  const { service, calls } = setup();
  const result = await service.createReport(request());

  assert.equal(calls.transactionCalls, 1);
  assert.equal(calls.committed, 1);
  assert.equal(calls.reportWrites.length, 1);
  assert.equal(calls.auditWrites.length, 1);
  const [{ documents: [report], options: reportOptions }] = calls.reportWrites;
  const [{ documents: [audit], options: auditOptions }] = calls.auditWrites;
  assert.equal(report.reporterUserId, reporterUserId);
  assert.equal(report.immediateChildSafetyRisk, false);
  assert.equal(report.handlingLevel, 2);
  assert.equal(report.documentPreservationStatus, 'Protected');
  assert.equal(Object.hasOwn(report, 'status'), false);
  assert.equal(Object.hasOwn(report, 'isRetentionHoldActive'), false);
  assert.equal(reportOptions.session.id, 'session-1');
  assert.equal(auditOptions.session, reportOptions.session);
  assert.equal(audit.actorUserId, reporterUserId);
  assert.equal(audit.action, 'REPORT_SUBMITTED');
  assert.equal(audit.targetType, 'Report');
  assert.equal(audit.targetId, '507f1f77bcf86cd799439099');
  assert.equal(audit.outcome, 'Allowed');
  assert.equal(typeof audit.correlationId, 'string');
  assert.equal(result.id, '507f1f77bcf86cd799439099');
  assert.equal(Object.hasOwn(result, 'documentPreservationStatus'), false);
  assert.equal(calls.holdCalls.length, 1);
  assert.equal(calls.holdCalls[0].targetType, 'user');
  assert.equal(calls.holdCalls[0].targetId, targetId);
  assert.equal(calls.holdCalls[0].session, reportOptions.session);
  assert.equal(calls.targetCalls[0].userId, targetId);
});

test('uses an externally supplied session without starting a nested transaction', async () => {
  const { service, calls } = setup();
  const session = { id: 'caller-session' };
  await service.createReport({ ...request({ immediateChildSafetyRisk: true }), session });

  assert.equal(calls.transactionCalls, 0);
  assert.equal(calls.reportWrites[0].options.session, session);
  assert.equal(calls.auditWrites[0].options.session, session);
  assert.equal(calls.reportWrites[0].documents[0].immediateChildSafetyRisk, true);
  assert.equal(calls.reportWrites[0].documents[0].handlingLevel, 3);
  assert.equal(calls.holdCalls[0].session, session);
});

test('recovers a deletion-boundary conflict in a separate transaction and flags follow-up', async () => {
  const error = Object.assign(new Error('deletion started'), { code: 'RETENTION_DELETION_IN_PROGRESS' });
  const { service, calls } = setup({ holdError: error });

  const result = await service.createReport(request());

  assert.equal(calls.transactionCalls, 2);
  assert.equal(calls.rolledBack, 1);
  assert.equal(calls.committed, 1);
  assert.equal(calls.recoveryCalls.length, 1);
  assert.equal(calls.holdCalls[0].session.id, 'session-1');
  assert.equal(calls.recoveryCalls[0].session.id, 'session-2');
  assert.equal(calls.reportWrites[0].documents[0].documentPreservationStatus, 'PartialFailure');
  assert.equal(calls.reportWrites[0].documents[0].documentPreservationFailure.followUpRequired, false);
  assert.equal(calls.auditWrites.length, 2);
  assert.equal(calls.auditWrites[1].documents[0].action, 'REPORT_PRESERVATION_FAILURE_FLAGGED');
  assert.equal(calls.auditWrites[1].options.session.id, 'session-2');
  assert.equal(Object.hasOwn(result, 'documentPreservationStatus'), false);
  assert.equal(Object.hasOwn(result, 'documentPreservationFailure'), false);
});

test('does not reveal target document state when deletion is still active', async () => {
  const holdError = Object.assign(new Error('deletion started'), { code: 'RETENTION_DELETION_IN_PROGRESS' });
  const recoveryError = Object.assign(new Error('deletion started'), { code: 'RETENTION_DELETION_IN_PROGRESS' });
  const { service, calls } = setup({ holdError, recoveryError });
  await assert.rejects(service.createReport(request()), {
    code: 'REPORT_SUBMISSION_TEMPORARILY_UNAVAILABLE',
    message: 'The report cannot be submitted right now. Please try again later.',
    statusCode: 409,
  });
  assert.equal(calls.reportWrites.length, 0);
});

test('rejects a user reporting their own account before persistence', async () => {
  const { service, calls } = setup();

  await assert.rejects(service.createReport({
    reporterUserId: targetId,
    body: { ...request().body },
  }), { code: 'REPORT_TARGET_FORBIDDEN', statusCode: 403 });
  assert.equal(calls.transactionCalls, 1);
  assert.equal(calls.rolledBack, 1);
  assert.equal(calls.reportWrites.length, 0);
});

test('rejects an uppercase ObjectId for the reporter account before persistence', async () => {
  const { service, calls } = setup();

  await assert.rejects(service.createReport({
    reporterUserId: targetId,
    body: { ...request().body, targetId: targetId.toUpperCase() },
  }), { code: 'REPORT_TARGET_FORBIDDEN', statusCode: 403 });
  assert.equal(calls.transactionCalls, 1);
  assert.equal(calls.rolledBack, 1);
  assert.equal(calls.targetCalls.length, 0);
  assert.equal(calls.reportWrites.length, 0);
});

test('rejects client-controlled report state before persistence', async () => {
  const { service, calls } = setup();
  for (const body of [
    { handlingLevel: 3 },
    { status: 'Resolved' },
    { reporterUserId: '507f1f77bcf86cd799439013' },
    { isRetentionHoldActive: false },
  ]) {
    await assert.rejects(service.createReport(request(body)), { code: 'VALIDATION_FAILED' });
  }
  assert.equal(calls.transactionCalls, 0);
  assert.equal(calls.reportWrites.length, 0);
  assert.equal(calls.auditWrites.length, 0);
});

test('audit failure propagates through the transaction and causes rollback', async () => {
  const { service, calls } = setup({ auditError: new Error('audit unavailable') });

  await assert.rejects(service.createReport(request()), /audit unavailable/);
  assert.equal(calls.transactionCalls, 1);
  assert.equal(calls.reportWrites.length, 1);
  assert.equal(calls.auditWrites.length, 1);
  assert.equal(calls.committed, 0);
  assert.equal(calls.rolledBack, 1);
});

test('report persistence failure prevents the audit write and propagates for rollback', async () => {
  const { service, calls } = setup({ reportError: new Error('report write failed') });

  await assert.rejects(service.createReport(request()), /report write failed/);
  assert.equal(calls.auditWrites.length, 0);
  assert.equal(calls.committed, 0);
  assert.equal(calls.rolledBack, 1);
});

test('ordinary reports do not place document holds', async () => {
  const { service, calls } = setup();

  const result = await service.createReport(request({ reasonCategory: 'spam' }));

  assert.equal(result.handlingLevel, 1);
  assert.equal(calls.reportWrites[0].documents[0].documentPreservationStatus, 'NotRequired');
  assert.deepEqual(calls.holdCalls, []);
  assert.deepEqual(calls.recoveryCalls, []);
});

test('a safety report can be filed when the target has no documents to preserve', async () => {
  const { service, calls } = setup({ holdResult: { outcome: 'NoDocuments' } });

  const result = await service.createReport(request());

  assert.equal(result.handlingLevel, 2);
  assert.equal(result.status, 'Open');
  assert.equal(calls.reportWrites[0].documents[0].documentPreservationStatus, 'NoDocuments');
  assert.equal(calls.auditWrites.length, 1);
  assert.deepEqual(calls.recoveryCalls, []);
});

test('recovery revalidates a review in the new transaction and flags unfinished cleanup', async () => {
  const holdError = Object.assign(new Error('deletion started'), { code: 'RETENTION_DELETION_IN_PROGRESS' });
  const { service, calls } = setup({
    holdError,
    recoveryResult: {
      outcome: 'Partial',
      fencedDocumentIds: [],
      crossedDeletionBoundaryDocuments: [{
        documentId: '507f1f77bcf86cd799439014',
        storageState: 'CleanupPending',
        cleanupJobStatus: 'NeedsReview',
        cleanupOutcome: 'StorageDeletedMetadataPending',
      }],
    },
  });

  const result = await service.createReport(request({ targetType: 'review' }));

  assert.deepEqual(calls.targetCalls, [
    { reviewId: targetId, reporterUserId, session: calls.holdCalls[0].session },
    { reviewId: targetId, reporterUserId, session: calls.recoveryCalls[0].session },
  ]);
  assert.notEqual(calls.targetCalls[0].session, calls.targetCalls[1].session);
  const [{ documents: [report], options }] = calls.reportWrites;
  assert.equal(options.session, calls.targetCalls[1].session);
  assert.equal(report.documentPreservationStatus, 'PartialFailure');
  assert.equal(report.documentPreservationFailure.followUpRequired, true);
  assert.equal(Object.hasOwn(result, 'documentPreservationFailure'), false);
});
