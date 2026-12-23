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

          const [tutor, tutorUser] = await Promise.all([
            TutorProfile.findOne({ userId: request.tutorId, approvalStatus: 'Approved' }).select('_id userId').session(session).lean().exec(),
            User.findOne({ _id: request.tutorId, role: 'tutor', status: 'active' }).select('_id').session(session).lean().exec(),
          ]);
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

    async listTutorReviews(tutorId) {
      if (typeof tutorId !== 'string' || !/^[a-f\d]{24}$/i.test(tutorId)) notFound();
      const [tutor, user] = await Promise.all([
        TutorProfile.findOne({ userId: tutorId, approvalStatus: 'Approved' }).select('_id').lean().exec(),
        User.findOne({ _id: tutorId, role: 'tutor', status: 'active' }).select('_id').lean().exec(),
      ]);
      if (!tutor || !user) notFound();
      const reviews = await Review.find({ tutorId, moderationStatus: 'Visible' })
        .select('tutorId rating comment createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .lean()
        .exec();
      return reviews.map(toReviewDto);
    },
  };
}
