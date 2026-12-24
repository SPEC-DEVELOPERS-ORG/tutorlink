import { randomUUID } from 'node:crypto';
import AdministrationError from '../domain/AdministrationError.js';

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

export default function createAdminReviewModerationService({
  moderateReview,
  AuditLog,
  withTransaction,
}) {
  if (typeof moderateReview !== 'function') {
    throw new TypeError('The Review moderation interface must be provided.');
  }
  if (typeof withTransaction !== 'function') {
    throw new TypeError('A transaction runner is required for review moderation.');
  }

  async function moderate({ actorUserId, reviewId, status, reason }) {
    if (typeof actorUserId !== 'string' || !/^[a-f\d]{24}$/i.test(actorUserId)) {
      throw invalid('A valid administrator ID is required.');
    }
    if (typeof reviewId !== 'string' || !/^[a-f\d]{24}$/i.test(reviewId)) {
      throw invalid('A valid review ID is required.');
    }
    if (!['Visible', 'Hidden'].includes(status)) throw invalid('status must be Visible or Hidden.');
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
      throw invalid('A moderation reason of 1 to 1000 characters is required.');
    }

    return withTransaction(async (session) => {
      const result = await moderateReview({
        reviewId,
        actorUserId,
        status,
        reason: reason.trim(),
        session,
      });
      await AuditLog.create([{
        actorUserId,
        action: `REVIEW_MODERATION_CHANGED:${status.toUpperCase()}`,
        reason: reason.trim(),
        targetType: 'Review',
        targetId: reviewId,
        outcome: 'Allowed',
        correlationId: randomUUID(),
      }], { session });
      return result;
    });
  }

  return { moderate };
}
