import { randomUUID } from 'node:crypto';

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BATCH_SIZE = 100;

export default function createServiceAddressCleanupService({
  TutoringRequest,
  Report,
  Review,
  ServiceAddressRetentionFence,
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
      {
        $lookup: {
          from: Report.collection.name,
          let: { parentId: '$parentId', tutorId: '$tutorId' },
          pipeline: [{
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$targetType', 'user'] },
                  { $in: ['$targetId', ['$$parentId', '$$tutorId']] },
                  { $gte: ['$handlingLevel', 2] },
                  { $eq: ['$isRetentionHoldActive', true] },
                ],
              },
            },
          }],
          as: 'activePartyHolds',
        },
      },
      {
        $lookup: {
          from: Review.collection.name,
          let: { requestId: '$_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$requestId', '$$requestId'] } } },
            { $project: { _id: 1 } },
          ],
          as: 'relatedReviews',
        },
      },
      {
        $lookup: {
          from: Report.collection.name,
          let: {
            reviewIds: {
              $map: { input: '$relatedReviews', as: 'review', in: '$$review._id' },
            },
          },
          pipeline: [{
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$targetType', 'review'] },
                  { $in: ['$targetId', '$$reviewIds'] },
                  { $gte: ['$handlingLevel', 2] },
                  { $eq: ['$isRetentionHoldActive', true] },
                ],
              },
            },
          }],
          as: 'activeReviewHolds',
        },
      },
      {
        $match: {
          $expr: {
            $and: [
              { $eq: [{ $size: '$activePartyHolds' }, 0] },
              { $eq: [{ $size: '$activeReviewHolds' }, 0] },
            ],
          },
        },
      },
      { $sort: { serviceAddressClosedAt: 1, _id: 1 } },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          status: 1,
          parentId: 1,
          tutorId: 1,
          serviceAddressClosedAt: 1,
        },
      },
    ]).exec();

    let cleared = 0;
    let held = 0;
    for (const request of candidates) {
      const result = await withTransaction(async (session) => {
        // Report submissions mutate this same singleton inside their transaction.
        const fenceResult = await ServiceAddressRetentionFence.updateOne(
          { _id: 'service-address-retention' },
          { $inc: { revision: 1 } },
          { session },
        ).exec();
        if (!fenceResult.matchedCount) throw new Error('Service-address retention fence is not initialized.');

        const reviews = await Review.find({ requestId: request._id })
          .select('_id').session(session).lean().exec();
        const holdTargets = [
          { targetType: 'user', targetId: { $in: [request.parentId, request.tutorId] } },
        ];
        if (reviews.length) {
          holdTargets.push({ targetType: 'review', targetId: { $in: reviews.map((review) => review._id) } });
        }
        const activeHold = await Report.findOne({
          handlingLevel: { $gte: 2 },
          isRetentionHoldActive: true,
          $or: holdTargets,
        }).select('_id').session(session).lean().exec();
        if (activeHold) return 'held';

        const terminalCondition = request.status === 'Cancelled'
          ? { cancelledAt: request.serviceAddressClosedAt }
          : { statusHistory: { $elemMatch: { toStatus: 'Completed', changedAt: request.serviceAddressClosedAt } } };
        const updateResult = await TutoringRequest.updateOne({
          _id: request._id,
          status: request.status,
          serviceAddress: { $exists: true, $nin: [null, ''] },
          ...terminalCondition,
        }, { $unset: { serviceAddress: 1 } }, { session }).exec();
        if (!updateResult.modifiedCount) return 'changed';
        await AuditLog.create([{
          actorType: 'System',
          action: 'SERVICE_ADDRESS_CLEARED_AFTER_RETENTION',
          targetType: 'tutoringRequest',
          targetId: request._id,
          outcome: 'Allowed',
          correlationId: randomUUID(),
        }], { session });
        return 'cleared';
      });
      if (result === 'held') held += 1;
      if (result === 'cleared') cleared += 1;
    }
    return { examined: candidates.length, cleared, held };
  }

  return { runBatch };
}
