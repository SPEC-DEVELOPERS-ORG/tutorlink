import { randomUUID } from 'node:crypto';
import AdministrationError from '../domain/AdministrationError.js';
import { reportSubmissionBody } from './reportSubmissionValidation.js';

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

function cannotReportSelf() {
  return new AdministrationError({
    code: 'REPORT_TARGET_FORBIDDEN',
    message: 'You cannot report your own account.',
    statusCode: 403,
  });
}

function reportTemporarilyUnavailable() {
  return new AdministrationError({
    code: 'REPORT_SUBMISSION_TEMPORARILY_UNAVAILABLE',
    message: 'The report cannot be submitted right now. Please try again later.',
    statusCode: 409,
  });
}

function requireTransactionRunner(withTransaction) {
  if (typeof withTransaction !== 'function') {
    throw new TypeError('A transaction runner is required for report submission.');
  }
}

function submissionDto(report) {
  return {
    id: String(report._id ?? report.id),
    targetType: report.targetType,
    targetId: String(report.targetId),
    reasonCategory: report.reasonCategory,
    handlingLevel: report.handlingLevel,
    immediateChildSafetyRisk: report.immediateChildSafetyRisk,
    status: report.status,
    createdAt: report.createdAt,
  };
}

export default function createReportSubmissionService({
  Report,
  ServiceAddressRetentionFence,
  AuditLog,
  accounts,
  reviewReportTargets,
  documentService,
  withTransaction,
}) {
  async function serializeServiceAddressHold(session) {
    if (!ServiceAddressRetentionFence) {
      throw new TypeError('A service-address retention fence is required for safety reports.');
    }
    // Address cleanup mutates this singleton before its final hold check and clear.
    const result = await ServiceAddressRetentionFence.updateOne(
      { _id: 'service-address-retention' },
      { $inc: { revision: 1 } },
      { session },
    ).exec();
    if (!result.matchedCount) throw new Error('Service-address retention fence is not initialized.');
  }

  async function validateTarget({ submission, reporterUserId, session }) {
    if (submission.targetType === 'user') {
      if (String(submission.targetId).toLowerCase() === String(reporterUserId).toLowerCase()) {
        throw cannotReportSelf();
      }
      await accounts.getAccount(submission.targetId);
      return;
    }

    if (typeof reviewReportTargets?.validateReportTarget !== 'function') {
      throw new TypeError('The Reviews report-target validation operation is required.');
    }
    await reviewReportTargets.validateReportTarget({
      reviewId: submission.targetId,
      reporterUserId,
      session,
    });
  }

  async function persistSubmission({ reporterUserId, submission, session, preservation }) {
    if (submission.handlingLevel >= 2) await serializeServiceAddressHold(session);
    const [report] = await Report.create([{
      reporterUserId,
      targetType: submission.targetType,
      targetId: submission.targetId,
      reasonCategory: submission.reasonCategory,
      explanation: submission.explanation,
      immediateChildSafetyRisk: submission.immediateChildSafetyRisk,
      handlingLevel: submission.handlingLevel,
      documentPreservationStatus: preservation.status,
      ...(preservation.failure ? { documentPreservationFailure: preservation.failure } : {}),
    }], { session });
    const correlationId = randomUUID();
    await AuditLog.create([{
      actorUserId: reporterUserId,
      action: 'REPORT_SUBMITTED',
      targetType: 'Report',
      targetId: report._id,
      outcome: 'Allowed',
      correlationId,
    }], { session });
    if (preservation.failure) {
      await AuditLog.create([{
        actorUserId: reporterUserId,
        action: 'REPORT_PRESERVATION_FAILURE_FLAGGED',
        targetType: 'Report',
        targetId: report._id,
        outcome: 'Partial',
        correlationId,
      }], { session });
    }
    return submissionDto(report);
  }

  async function createReport({ reporterUserId, body, session }) {
    if (typeof reporterUserId !== 'string' || !/^[a-f\d]{24}$/i.test(reporterUserId)) {
      throw invalid('A valid authenticated reporter ID is required.');
    }
    const submission = reportSubmissionBody(body);
    const persist = async (transactionSession) => {
      await validateTarget({ submission, reporterUserId, session: transactionSession });
      let preservationStatus = 'NotRequired';
      if (submission.handlingLevel >= 2) {
        if (typeof documentService?.placeReportRetentionHold !== 'function') {
          throw new TypeError('A4 report retention hold operation is required for safety reports.');
        }
        const hold = await documentService.placeReportRetentionHold({
          targetType: submission.targetType,
          targetId: submission.targetId,
          session: transactionSession,
        });
        preservationStatus = hold.outcome === 'NoDocuments' ? 'NoDocuments' : 'Protected';
      }
      return persistSubmission({
        reporterUserId,
        submission,
        session: transactionSession,
        preservation: { status: preservationStatus },
      });
    };

    if (session) return persist(session);
    requireTransactionRunner(withTransaction);
    try {
      return await withTransaction(persist);
    } catch (error) {
      if (error?.code !== 'RETENTION_DELETION_IN_PROGRESS') throw error;
      if (typeof documentService?.recoverReportRetentionHold !== 'function') {
        throw new TypeError('A4 report retention recovery operation is required after a deletion-boundary conflict.');
      }
      try {
        return await withTransaction(async (recoverySession) => {
          await validateTarget({ submission, reporterUserId, session: recoverySession });
          const recovery = await documentService.recoverReportRetentionHold({
            targetType: submission.targetType,
            targetId: submission.targetId,
            session: recoverySession,
          });
          const failure = recovery.outcome === 'Partial'
            ? {
              reason: 'RETENTION_DELETION_IN_PROGRESS',
              occurredAt: new Date(),
              followUpRequired: recovery.crossedDeletionBoundaryDocuments.some(
                (document) => document.storageState !== 'Deleted',
              ),
              fencedDocumentIds: recovery.fencedDocumentIds,
              crossedDeletionBoundaryDocuments: recovery.crossedDeletionBoundaryDocuments,
            }
            : undefined;
          const preservationStatus = failure
            ? 'PartialFailure'
            : (recovery.outcome === 'NoDocuments' ? 'NoDocuments' : 'Protected');
          return persistSubmission({
            reporterUserId,
            submission,
            session: recoverySession,
            preservation: { status: preservationStatus, failure },
          });
        });
      } catch (recoveryError) {
        if (recoveryError?.code === 'RETENTION_DELETION_IN_PROGRESS') {
          throw reportTemporarilyUnavailable();
        }
        throw recoveryError;
      }
    }
  }

  return { createReport };
}
