import Review from './infrastructure/models/Review.js';
import createReviewReportTargetService from './application/reportTargetService.js';

export default function createReviewsModule({ models = {} } = {}) {
  const reportTargets = createReviewReportTargetService({ Review: models.Review ?? Review });
  return { reportTargets };
}
