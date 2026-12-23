import assert from 'node:assert/strict';
import test from 'node:test';

import createReportSubmissionService from '../../src/modules/administration/application/reportSubmissionService.js';

const reporterUserId = '507f1f77bcf86cd799439011';
const targetId = '507f1f77bcf86cd799439012';

function setup({ reportError, auditError } = {}) {
  const calls = { reportWrites: [], auditWrites: [], transactionCalls: 0, committed: 0, rolledBack: 0 };
  const Report = {
    async create(documents, options) {
      calls.reportWrites.push({ documents, options });
      if (reportError) throw reportError;
      return [{
        _id: '507f1f77bcf86cd799439099',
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
  const service = createReportSubmissionService({ Report, AuditLog, withTransaction });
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
