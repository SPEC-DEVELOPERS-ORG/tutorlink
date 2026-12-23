import { randomUUID } from 'node:crypto';
import AdministrationError from '../domain/AdministrationError.js';
import { reportSubmissionBody } from './reportSubmissionValidation.js';

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

function requireTransactionRunner(withTransaction) {
  if (typeof withTransaction !== 'function') {
    throw new TypeError('A transaction runner is required for report submission.');
  }
}

export default function createReportSubmissionService({ Report, AuditLog, withTransaction }) {
  async function createReport({ reporterUserId, body, session }) {
    if (typeof reporterUserId !== 'string' || !/^[a-f\d]{24}$/i.test(reporterUserId)) {
      throw invalid('A valid authenticated reporter ID is required.');
    }
    const submission = reportSubmissionBody(body);
    const correlationId = randomUUID();

    const persist = async (transactionSession) => {
      const [report] = await Report.create([{
        reporterUserId,
        targetType: submission.targetType,
        targetId: submission.targetId,
        reasonCategory: submission.reasonCategory,
        explanation: submission.explanation,
        immediateChildSafetyRisk: submission.immediateChildSafetyRisk,
        handlingLevel: submission.handlingLevel,
      }], { session: transactionSession });
      await AuditLog.create([{
        actorUserId: reporterUserId,
        action: 'REPORT_SUBMITTED',
        targetType: 'Report',
        targetId: report._id,
        outcome: 'Allowed',
        correlationId,
      }], { session: transactionSession });
      return report.toObject();
    };

    if (session) return persist(session);
    requireTransactionRunner(withTransaction);
    return withTransaction(persist);
  }

  return { createReport };
}
