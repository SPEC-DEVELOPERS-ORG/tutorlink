import { apiRequest } from '../../../services/apiClient';

/**
 * ASSUMPTION: Review endpoints (B7) are not yet merged to staging.
 * Field names match backend/src/modules/reviews/infrastructure/models/Review.js:
 * { requestId, tutorId, rating (int 1-5), comment?, moderationStatus: 'Visible' | 'Hidden' }.
 */
export async function submitReview({ requestId, rating, comment }) {
  const body = { rating };
  if (typeof comment === 'string' && comment.trim()) {
    body.comment = comment.trim();
  }
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/review`, {
    method: 'POST',
    body,
  });
}

export async function listTutorReviews(tutorId, params = {}) {
  return apiRequest(`/tutors/${encodeURIComponent(tutorId)}/reviews`, {
    method: 'GET',
    query: params,
  });
}
