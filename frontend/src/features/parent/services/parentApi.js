import { apiRequest } from '../../../services/apiClient';
import { handleMockRequest, isMockModeEnabled } from '../../../mocks/mockClient';
import { registerParentMockHandlers } from '../../../mocks/services/parentMockService';

/**
 * Backend parent profile routes (confirmed in backend/src/modules/parents/presentation/parentProfileRoutes.js):
 * - GET   /api/v1/parents/me
 * - POST  /api/v1/parents/me
 * - PATCH /api/v1/parents/me
 *
 * Accepted fields: { learnerGrade, subjects, neighborhood }.
 * When EXPO_PUBLIC_USE_MOCKS=true, requests are routed to the separate JS mock service.
 */
function toParentProfilePayload(payload) {
  return {
    learnerGrade: typeof payload?.learnerGrade === 'string' ? payload.learnerGrade.trim() : '',
    subjects: Array.isArray(payload?.subjects) ? payload.subjects : [],
    neighborhood: typeof payload?.neighborhood === 'string' ? payload.neighborhood.trim() : '',
  };
}

function executeRequest(path, options) {
  if (isMockModeEnabled()) {
    registerParentMockHandlers();
    return handleMockRequest(path, options);
  }
  return apiRequest(path, options);
}

export async function getMyParentProfile() {
  return executeRequest('/parents/me', {
    method: 'GET',
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function createMyParentProfile(payload) {
  return executeRequest('/parents/me', {
    method: 'POST',
    body: toParentProfilePayload(payload),
  });
}

export async function updateMyParentProfile(payload) {
  return executeRequest('/parents/me', {
    method: 'PATCH',
    body: toParentProfilePayload(payload),
  });
}
