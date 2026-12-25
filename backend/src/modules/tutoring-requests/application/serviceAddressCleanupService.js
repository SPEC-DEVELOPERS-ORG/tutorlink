import { randomUUID } from 'node:crypto';

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BATCH_SIZE = 100;

export default function createServiceAddressCleanupService({
  TutoringRequest,
  Report,
  Review,
  AuditLog,
  withTransaction,
  now = () => new Date(),
}) {
  async function runBatch({ limit = MAX_BATCH_SIZE } = {}) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_BATCH_SIZE) {
      throw new TypeError(`Batch limit must be an integer from 1 to ${MAX_BATCH_SIZE}.`);
    }
    if (typeof withTransaction !== 'function') {
      throw new TypeError('A transaction runner is required for service-address cleanup.');
    }

    const cutoff = new Date(now().getTime() - RETENTION_MS);
    const candidates = await TutoringRequest.aggregate([
      {
        $match: {
          status: { $in: ['Completed', 'Cancelled'] },
          serviceAddress: { $exists: true, $nin: [null, ''] },
        },
      },
      {
        $set: {
          serviceAddressClosedAt: {
            $cond: [
              { $eq: ['$status', 'Cancelled'] },
              '$cancelledAt',
              {
                $let: {
                  vars: {
                    completion: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: { $ifNull: ['$statusHistory', []] },
                            as: 'entry',
                            cond: { $eq: ['$$entry.toStatus', 'Completed'] },
                          },
                        },
                        -1,
                      ],
                    },
                  },
                  in: '$$completion.changedAt',
                },
              },
            ],
          },
        },
      },
      { $match: { serviceAddressClosedAt: { $type: 'date', $lte: cutoff } } },
      { $sort: { serviceAddressClosedAt: 1, _id: 1 } },
      { $limit: limit },
      { $project: { _id: 1, status: 1, parentId: 1, tutorId: 1, serviceAddressClosedAt: 1 } },
    ]).exec();

    if (!candidates.length) return { examined: 0, cleared: 0, held: 0 };

    const partyIds = [...new Set(candidates.flatMap((request) => [String(request.parentId), String(request.tutorId)]))];
    const requestIds = candidates.map((request) => request._id);
    const candidateReviews = await Review.find({ requestId: { $in: requestIds } })
      .select('_id requestId').lean().exec();
    const reviewRequestIds = new Map(candidateReviews.map((review) => [String(review._id), String(review.requestId)]));
    const activeReports = await Report.find({
      handlingLevel: { $gte: 2 },
      isRetentionHoldActive: true,
      $or: [
        { targetType: 'user', targetId: { $in: partyIds } },
        { targetType: 'review', targetId: { $in: candidateReviews.map((review) => review._id) } },
      ],
    }).select('targetType targetId').lean().exec();
    const heldPartyIds = new Set(activeReports
      .filter((report) => report.targetType === 'user')
      .map((report) => String(report.targetId)));
    for (const report of activeReports.filter((item) => item.targetType === 'review')) {
      const requestId = reviewRequestIds.get(String(report.targetId));
      if (requestId) heldPartyIds.add(`request:${requestId}`);
    }

    let cleared = 0;
    let held = 0;
    for (const request of candidates) {
      if (heldPartyIds.has(String(request.parentId)) || heldPartyIds.has(String(request.tutorId)) ||
        heldPartyIds.has(`request:${request._id}`)) {
        held += 1;
        continue;
      }
      const changed = await withTransaction(async (session) => {
        const terminalCondition = request.status === 'Cancelled'
          ? { cancelledAt: request.serviceAddressClosedAt }
          : { statusHistory: { $elemMatch: { toStatus: 'Completed', changedAt: request.serviceAddressClosedAt } } };
        const result = await TutoringRequest.updateOne({
          _id: request._id,
          status: request.status,
          serviceAddress: { $exists: true, $nin: [null, ''] },
          ...terminalCondition,
        }, { $unset: { serviceAddress: 1 } }, { session }).exec();
        if (!result.modifiedCount) return false;
        await AuditLog.create([{
          actorType: 'System',
          action: 'SERVICE_ADDRESS_CLEARED_AFTER_RETENTION',
          targetType: 'tutoringRequest',
          targetId: request._id,
          outcome: 'Allowed',
          correlationId: randomUUID(),
        }], { session });
        return true;
      });
      if (changed) cleared += 1;
    }
    return { examined: candidates.length, cleared, held };
  }

  return { runBatch };
}
