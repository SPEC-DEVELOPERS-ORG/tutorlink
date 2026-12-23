export default function createReviewController({ service }) {
  return {
    submit: async (request, response, next) => {
      try {
        const review = await service.submitReview(request.auth.userId, request.body);
        response.set('Cache-Control', 'no-store');
        return response.status(201).json({ success: true, data: review });
      } catch (error) {
        return next(error);
      }
    },
    listForTutor: async (request, response, next) => {
      try {
        const reviews = await service.listTutorReviews(request.params.id);
        response.set('Cache-Control', 'no-store');
        return response.status(200).json({ success: true, data: reviews });
      } catch (error) {
        return next(error);
      }
    },
  };
}
