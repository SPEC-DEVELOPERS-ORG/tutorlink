import { randomUUID } from 'node:crypto';
import AdministrationError from '../domain/AdministrationError.js';

const reportFields = [
  'targetType',
  'targetId',
  'reasonCategory',
  'handlingLevel',
  'immediateChildSafetyRisk',
  'explanation',
  'status',
  'resolvedBy',
  'resolutionNote',
  'isRetentionHoldActive',
  'retentionHoldReleasedAt',
  'documentPreservationStatus',
  'documentPreservationFailure',
  'createdAt',
  'updatedAt',
];

function reportDto(report) {
  const dto = Object.fromEntries([
    ['id', report._id?.toString?.() ?? report.id],
    ...reportFields.map((field) => [
      field,
      report[field]?.toString && ['targetId', 'resolvedBy'].includes(field)
        ? report[field].toString()
        : report[field],
    ]),
  ]);
  if (report.documentPreservationFailure) {
    const failure = report.documentPreservationFailure;
    dto.documentPreservationFailure = {
      reason: failure.reason,
      occurredAt: failure.occurredAt,
      followUpRequired: failure.followUpRequired,
      fencedDocumentIds: (failure.fencedDocumentIds ?? []).map(String),
      crossedDeletionBoundaryDocuments: (failure.crossedDeletionBoundaryDocuments ?? []).map((document) => ({
        documentId: String(document.documentId),
        storageState: document.storageState,
        cleanupJobStatus: document.cleanupJobStatus,
        cleanupOutcome: document.cleanupOutcome,
      })),
    };
  }
  return dto;
}

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

function notFound() {
  return new AdministrationError({ code: 'RESOURCE_NOT_FOUND', message: 'Report not found.', statusCode: 404 });
}

function conflict() {
  return new AdministrationError({ code: 'INVALID_STATE', message: 'The report is already closed.', statusCode: 409 });
}

export default function createAdminReportQueryService({
  Report,
  AuditLog,
  statistics,
  reportOutcomeNotifications,
  withTransaction,
}) {
  async function listReports({ page, limit, status, handlingLevel, targetType }) {
    const filter = {};
    if (status !== undefined) filter.status = status;
    if (handlingLevel !== undefined) filter.handlingLevel = handlingLevel;
    if (targetType !== undefined) filter.targetType = targetType;

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .select('-reporterUserId')
        .sort({ handlingLevel: -1, createdAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      Report.countDocuments(filter).exec(),
    ]);

    return { items: reports.map(reportDto), total, page, limit };
  }

  async function handleReport({ actorUserId, reportId, status, reason }) {
    if (!/^[a-f\d]{24}$/i.test(reportId ?? '')) throw invalid('A valid report ID is required.');
    if (!['Under Review', 'Resolved', 'Dismissed'].includes(status)) throw invalid('status is invalid.');
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
      throw invalid('A decision reason of 1 to 1000 characters is required.');
    }
    if (typeof withTransaction !== 'function') throw new TypeError('A transaction runner is required for report decisions.');

    return withTransaction(async (session) => {
      const report = await Report.findById(reportId)
        .select('+reporterUserId')
        .session(session)
        .exec();
      if (!report) throw notFound();
      if (['Resolved', 'Dismissed'].includes(report.status)) throw conflict();

      report.status = status;
      report.resolvedBy = ['Resolved', 'Dismissed'].includes(status) ? actorUserId : undefined;
      report.resolutionNote = reason.trim();
      await report.save({ session });
      await AuditLog.create([{
        actorUserId,
        action: `REPORT_STATUS_CHANGED:${status.toUpperCase().replaceAll(' ', '_')}`,
        reason: reason.trim(),
        targetType: 'Report',
        targetId: report._id,
        outcome: 'Allowed',
        correlationId: randomUUID(),
      }], { session });
      if (
        report.handlingLevel === 2
        && ['Resolved', 'Dismissed'].includes(status)
        && report.reporterUserId
        && typeof reportOutcomeNotifications?.create === 'function'
      ) {
        await reportOutcomeNotifications.create({
          userId: report.reporterUserId,
          eventType: 'ReportOutcome',
          message: `Your safety report was ${status.toLowerCase()}.`,
          relatedResourceType: 'report',
          relatedResourceId: report._id,
          deduplicationKey: `report:${report._id}:outcome:${status}`,
        }, { session });
      }
      return reportDto(report.toObject());
    });
  }

  async function getStatistics() {
    if (!statistics || ['countUsers', 'countApprovedTutors', 'countRequests'].some(
      (operation) => typeof statistics[operation] !== 'function',
    )) {
      throw new TypeError('Platform statistics interfaces are not configured.');
    }
    const [totalUsers, approvedTutors, tutoringRequests] = await Promise.all([
      statistics.countUsers(),
      statistics.countApprovedTutors(),
      statistics.countRequests(),
    ]);
    return { totalUsers, approvedTutors, tutoringRequests };
  }

  return { listReports, handleReport, getStatistics };
}
