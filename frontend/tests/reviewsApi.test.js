jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(),
}));

import { apiRequest } from '../src/services/apiClient';
import { listTutorReviews, submitReview } from '../src/features/reviews/services/reviewsApi';

describe('review API integration', () => {
  beforeEach(() => jest.clearAllMocks());

  test('submits the request ID in the review payload at the B7 endpoint', async () => {
    await submitReview({ requestId: 'request-1', rating: 5, comment: ' Helpful ' });

    expect(apiRequest).toHaveBeenCalledWith('/reviews', {
      method: 'POST',
      body: { requestId: 'request-1', rating: 5, comment: 'Helpful' },
    });
  });

  test('forwards pagination options when listing tutor reviews', async () => {
    await listTutorReviews('tutor-1', { page: 2, limit: 10 });

    expect(apiRequest).toHaveBeenCalledWith('/tutors/tutor-1/reviews', {
      method: 'GET',
      query: { page: 2, limit: 10 },
    });
  });
});
