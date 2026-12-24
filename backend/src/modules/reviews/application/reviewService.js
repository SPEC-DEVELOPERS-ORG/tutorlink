import ReviewError from '../domain/ReviewError.js';

function invalid(message, errors) {
  throw new ReviewError({ code: 'VALIDATION_FAILED', message, errors });
}

function validateSubmission(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('A JSON object is required.', [{ field: 'body', message: 'A JSON object is required.' }]);
  }
  const unknown = Object.keys(input).filter((field) => !['requestId', 'rating', 'comment'].includes(field));
  if (unknown.length) {
    invalid('Unsupported review fields.', unknown.map((field) => ({ field, message: 'This field is not accepted.' })));
  }
  const errors = [];
  if (typeof input.requestId !== 'string' || !/^[a-f\d]{24}$/i.test(input.requestId)) {
    errors.push({ field: 'requestId', message: 'A valid request ID is required.' });
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.push({ field: 'rating', message: 'Rating must be an integer from 1 to 5.' });
  }
  if (input.comment !== undefined && typeof input.comment !== 'string') {
    errors.push({ field: 'comment', message: 'Comment must be a string.' });
  }
  if (errors.length) invalid('Review data is invalid.', errors);
  return {
    requestId: input.requestId,
    rating: input.rating,
    ...(input.comment?.trim() ? { comment: input.comment.trim() } : {}),
  };
}

function notFound() {
  throw new ReviewError({ code: 'RESOURCE_NOT_FOUND', message: 'The requested resource was not found.', statusCode: 404 });
}

function notEligible() {
  throw new ReviewError({ code: 'REVIEW_NOT_ELIGIBLE', message: 'A review can be submitted only by the parent of a completed arrangement.', statusCode: 409 });
}

function duplicateReview() {
  throw new ReviewError({ code: 'REVIEW_ALREADY_EXISTS', message: 'A review has already been submitted for this arrangement.', statusCode: 409 });
}

function toReviewDto(review) {
  return {
    id: String(review._id ?? review.id),
    ...(review.requestId ? { requestId: String(review.requestId) } : {}),
    tutorId: String(review.tutorId),
    rating: review.rating,
    ...(review.comment !== undefined ? { comment: review.comment } : {}),
    ...(review.createdAt ? { createdAt: review.createdAt } : {}),
  };
}

const MAX_REVIEW_PAGE_SIZE = 50;
const moderationStatuses = new Set(['Visible', 'Hidden']);

function parseReviewPagination(query = {}) {
  const unsupported = Object.keys(query).find((key) => !['page', 'limit'].includes(key));
  const errors = [];
  if (unsupported) errors.push({ field: unsupported, message: 'This query parameter is not accepted.' });
  function parse(value, field, defaultValue, maximum = Number.MAX_SAFE_INTEGER) {
    if (value === undefined) return defaultValue;
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      errors.push({ field, message: 'Use a positive integer.' });
      return defaultValue;
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed > maximum) {
      errors.push({ field, message: field === 'limit'
        ? `Use a positive integer no greater than ${MAX_REVIEW_PAGE_SIZE}.`
        : 'Use a positive integer.' });
      return defaultValue;
    }
    return parsed;
  }
  const page = parse(query.page, 'page', 1);
  const limit = parse(query.limit, 'limit', 20, MAX_REVIEW_PAGE_SIZE);
  if (!Number.isSafeInteger((page - 1) * limit)) {
    errors.push({ field: 'page', message: 'The requested page is too large.' });
  }
  if (errors.length) invalid('Review pagination is invalid.', errors);
  return { page, limit };
}

export default function createReviewService({
  Review,
  TutoringRequest,
  TutorProfile,
  User,
  updateTutorRatingSummary,
  withTransaction,
}) {
  if (typeof updateTutorRatingSummary !== 'function') {
    throw new TypeError('Tutor rating summary integration is required.');
  }
  if (typeof withTransaction !== 'function') throw new TypeError('Transaction runner is required.');

  return {
    async submitReview(parentId, input) {
      const submission = validateSubmission(input);
      try {
        return await withTransaction(async (session) => {
          const request = await TutoringRequest.findById(submission.requestId).session(session).lean().exec();
          if (!request) notFound();
          if (String(request.parentId) !== String(parentId) || request.status !== 'Completed') notEligible();

          const tutor = await TutorProfile.findOne({ userId: request.tutorId, approvalStatus: 'Approved' })
            .select('_id userId').session(session).lean().exec();
          const tutorUser = await User.findOne({ _id: request.tutorId, role: 'tutor', status: 'active' })
            .select('_id').session(session).lean().exec();
          if (!tutor || !tutorUser) notFound();

          const review = new Review({
            requestId: request._id,
            tutorId: request.tutorId,
            rating: submission.rating,
            ...(submission.comment ? { comment: submission.comment } : {}),
          });
          await review.save({ session });
          const aggregation = Review.aggregate([
            { $match: { tutorId: request.tutorId, moderationStatus: 'Visible' } },
            { $group: { _id: null, ratingAvg: { $avg: '$rating' }, ratingCount: { $sum: 1 } } },
          ]);
          aggregation.session(session);
          const [summary] = await aggregation.exec();
          await updateTutorRatingSummary(request.tutorId, {
            ratingAvg: summary?.ratingAvg ?? 0,
            ratingCount: summary?.ratingCount ?? 0,
            session,
          });
          return toReviewDto(review);
        });
      } catch (error) {
        if (error?.code === 11000) duplicateReview();
        throw error;
      }
    },

    async listTutorReviews(tutorId, query) {
      if (typeof tutorId !== 'string' || !/^[a-f\d]{24}$/i.test(tutorId)) notFound();
      const { page, limit } = parseReviewPagination(query);
      const [tutor, user] = await Promise.all([
        TutorProfile.findOne({ userId: tutorId, approvalStatus: 'Approved' }).select('_id').lean().exec(),
        User.findOne({ _id: tutorId, role: 'tutor', status: 'active' }).select('_id').lean().exec(),
      ]);
      if (!tutor || !user) notFound();
      const filter = { tutorId, moderationStatus: 'Visible' };
      const [totalItems, reviews] = await Promise.all([
        Review.countDocuments(filter).exec(),
        Review.find(filter)
        .select('tutorId rating comment createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      ]);
      return {
        data: reviews.map(toReviewDto),
        pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
      };
    },

    async moderateReview({ reviewId, actorUserId, status, reason, session }) {
      const errors = [];
      if (typeof reviewId !== 'string' || !/^[a-f\d]{24}$/i.test(reviewId)) {
        errors.push({ field: 'reviewId', message: 'A valid review ID is required.' });
      }
      if (typeof actorUserId !== 'string' || !/^[a-f\d]{24}$/i.test(actorUserId)) {
        errors.push({ field: 'actorUserId', message: 'A valid administrator ID is required.' });
      }
      if (!moderationStatuses.has(status)) {
        errors.push({ field: 'status', message: 'Status must be Visible or Hidden.' });
      }
      if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
        errors.push({ field: 'reason', message: 'A moderation reason of 1 to 1000 characters is required.' });
      }
      if (errors.length) invalid('Review moderation data is invalid.', errors);
      if (!session) throw new TypeError('A transaction session is required for review moderation.');

      const review = await Review.findById(reviewId).session(session).exec();
      if (!review) notFound();

      review.moderationStatus = status;
      review.moderatedBy = actorUserId;
      review.moderatedAt = new Date();
      review.moderationReason = reason.trim();
      await review.save({ session });

      const aggregation = Review.aggregate([
        { $match: { tutorId: review.tutorId, moderationStatus: 'Visible' } },
        { $group: { _id: null, ratingAvg: { $avg: '$rating' }, ratingCount: { $sum: 1 } } },
      ]);
      aggregation.session(session);
      const [summary] = await aggregation.exec();
      await updateTutorRatingSummary(review.tutorId, {
        ratingAvg: summary?.ratingAvg ?? 0,
        ratingCount: summary?.ratingCount ?? 0,
        session,
      });

      return {
        id: String(review._id ?? review.id),
        tutorId: String(review.tutorId),
        moderationStatus: review.moderationStatus,
        moderatedBy: String(review.moderatedBy),
        moderatedAt: review.moderatedAt,
        moderationReason: review.moderationReason,
      };
    },
  };
}

export { MAX_REVIEW_PAGE_SIZE };
