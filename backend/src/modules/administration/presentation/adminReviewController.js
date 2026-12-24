import { reviewModerationBody } from './adminReviewValidation.js';

export default function createAdminReviewController({ service }) {
  return {
    async moderateReview(request, response) {
      const result = await service.moderate({
        actorUserId: request.auth.userId,
        reviewId: request.params.id,
        ...reviewModerationBody(request.body),
      });
      return response.status(200).json({ success: true, data: result });
    },
  };
}
