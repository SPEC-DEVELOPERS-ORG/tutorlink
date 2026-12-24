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

export default function createAdminReportQueryService({ Report }) {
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

  return { listReports };
}
