import { apiRequest } from '../../../services/apiClient';

/**
 * ASSUMPTION: Backend parent profile routes are not yet merged to staging.
 * Field names match backend/src/modules/parents/infrastructure/models/ParentProfile.js:
 * { userId, learnerGrade, subjects, neighborhood }.
 * Coordinate exact endpoint path with Anwar (A2) when docs/api/ is published.
 */
export async function getMyParentProfile() {
  return apiRequest('/parents/me', { method: 'GET', noStore: true });
}

function toParentProfilePayload(payload) {
  return {
    learnerGrade: payload.learnerGrade,
    subjects: Array.isArray(payload.subjects) ? payload.subjects : [],
    neighborhood: payload.neighborhood,
  };
}

export async function createMyParentProfile(payload) {
  return apiRequest('/parents/me', {
    method: 'POST',
    body: toParentProfilePayload(payload),
  });
}

export async function updateMyParentProfile(payload) {
  return apiRequest('/parents/me', {
    method: 'PATCH',
    body: toParentProfilePayload(payload),
  });
}
