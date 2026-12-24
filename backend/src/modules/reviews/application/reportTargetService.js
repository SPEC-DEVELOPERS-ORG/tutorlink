import ReviewError from '../domain/ReviewError.js';

const objectIdPattern = /^[a-f\d]{24}$/i;

function invalidId() {
  return new ReviewError({
    code: 'VALIDATION_FAILED',
    message: 'A valid review and reporter ID are required.',
    statusCode: 400,
  });
}

function notReportable() {
  return new ReviewError({
    code: 'REPORT_TARGET_NOT_FOUND',
    message: 'The review was not found or is not reportable.',
    statusCode: 404,
  });
}

export default function createReviewReportTargetService({ Review }) {
  async function validateReportTarget({ reviewId, reporterUserId, session }) {
    if (!objectIdPattern.test(reviewId ?? '') || !objectIdPattern.test(reporterUserId ?? '')) {
      throw invalidId();
    }
    if (!session) throw new TypeError('A MongoDB session is required for report target validation.');

    const review = await Review.findOne({ _id: reviewId, moderationStatus: 'Visible' })
      .select('_id')
      .session(session)
      .lean()
      .exec();
    if (!review) throw notReportable();

    return { reviewId: review._id.toString() };
  }

  return { validateReportTarget };
}
