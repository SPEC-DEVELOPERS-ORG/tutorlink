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
        const result = await service.listTutorReviews(request.params.id, request.query);
        response.set('Cache-Control', 'no-store');
        return response.status(200).json({ success: true, ...result });
      } catch (error) {
        return next(error);
      }
    },
  };
}
