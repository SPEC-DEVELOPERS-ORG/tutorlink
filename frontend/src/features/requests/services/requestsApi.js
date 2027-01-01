import { apiRequest } from '../../../services/apiClient';

/**
 * Confirmed B5 backend routes on origin/staging
 * (backend/src/modules/tutoring-requests/presentation/tutoringRequestRoutes.js):
 * - GET   /api/v1/requests?page=1&limit=20   (parent, tutor; max limit 50)
 * - GET   /api/v1/requests/:id               (parent, tutor)
 * - PATCH /api/v1/requests/:id/accept        (tutor)
 * - PATCH /api/v1/requests/:id/decline       (tutor)
 * - PATCH /api/v1/requests/:id/withdraw      (parent)
 * - PATCH /api/v1/requests/:id/cancel        (parent, tutor)
 *
 * NOTE: B6 completion confirmation/rejection and service-address update routes are
 * not yet merged into staging and are intentionally not called here.
 */
export async function listRequests(params = {}) {
  const query = {};
  if (params.page !== undefined) query.page = params.page;
  if (params.limit !== undefined) query.limit = params.limit;

  return apiRequest('/requests', {
    method: 'GET',
    query,
  });
}

export async function getRequestById(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}`, {
    method: 'GET',
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function acceptRequest(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/accept`, {
    method: 'PATCH',
  });
}

export async function declineRequest(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/decline`, {
    method: 'PATCH',
  });
}

export async function withdrawRequest(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/withdraw`, {
    method: 'PATCH',
  });
}

export async function cancelRequest(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/cancel`, {
    method: 'PATCH',
  });
}
