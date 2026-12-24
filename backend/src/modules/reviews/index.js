import Review from './infrastructure/models/Review.js';
import TutoringRequest from '../tutoring-requests/infrastructure/models/TutoringRequest.js';
import TutorProfile from '../tutors/infrastructure/models/TutorProfile.js';
import User from '../auth/infrastructure/models/User.js';
import { withDatabaseTransaction } from '../../config/database.js';
import createReviewService from './application/reviewService.js';
import createReviewReportTargetService from './application/reportTargetService.js';
import createReviewController from './presentation/reviewController.js';
import createReviewRoutes from './presentation/reviewRoutes.js';

export default function createReviewModule({
  authenticate,
  authorizeRoles,
  updateTutorRatingSummary,
  transactionRunner = withDatabaseTransaction,
  models = {},
}) {
  const ReviewModel = models.Review ?? Review;
  const service = createReviewService({
    Review: ReviewModel,
    TutoringRequest: models.TutoringRequest ?? TutoringRequest,
    TutorProfile: models.TutorProfile ?? TutorProfile,
    User: models.User ?? User,
    updateTutorRatingSummary,
    withTransaction: transactionRunner,
  });
  const controller = createReviewController({ service });
  const routes = createReviewRoutes({ controller, authenticate, authorizeRoles });
  const reportTargets = createReviewReportTargetService({ Review: ReviewModel });
  return { ...routes, service, controller, reportTargets };
}
