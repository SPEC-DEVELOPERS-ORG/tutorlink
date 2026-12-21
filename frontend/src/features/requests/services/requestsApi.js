import { apiRequest } from '../../../services/apiClient';

/**
 * ASSUMPTION: Request/arrangement lifecycle routes (B5/B6) are not yet merged to staging.
 * Paths follow TutorLink_Implementation_Technical_Reference.md (`/api/v1/requests`).
 * Sensitive detail reads ALWAYS pass `noStore: true` and are never persisted or logged.
 */
export async function listRequests(params = {}) {
  return apiRequest('/requests', {
    method: 'GET',
    query: params,
  });
}

export async function getRequestDetail(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}`, {
    method: 'GET',
    noStore: true,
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

export async function cancelArrangement(requestId, reason) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/cancel`, {
    method: 'PATCH',
    body: { reason: reason.trim() },
  });
}

export async function markArrangementComplete(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/complete`, {
    method: 'PATCH',
  });
}

export async function confirmArrangementCompletion(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/completion/confirm`, {
    method: 'PATCH',
  });
}

export async function rejectArrangementCompletion(requestId) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/completion/reject`, {
    method: 'PATCH',
  });
}

export async function updateServiceAddress(requestId, serviceAddress) {
  return apiRequest(`/requests/${encodeURIComponent(requestId)}/service-address`, {
    method: 'PATCH',
    body: { serviceAddress: serviceAddress.trim() },
    noStore: true,
  });
}

export async function submitReport(payload) {
  return apiRequest('/reports', {
    method: 'POST',
    body: {
      targetType: payload.targetType,
      targetId: payload.targetId,
      reasonCategory: payload.reasonCategory,
      explanation: payload.explanation.trim(),
    },
  });
}
