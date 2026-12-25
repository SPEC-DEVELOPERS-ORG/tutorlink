import { apiRequest } from '../../../services/apiClient';
import { normalizeTutoringRequestValues } from '../utils/validateTutoringRequest';

/**
 * B5 tutoring-request submission endpoint (confirmed on origin/staging):
 * - POST /api/v1/requests (parent role required)
 *
 * Required body fields:
 *   tutorId, learnerGradeLevel, subjects (non-empty string[]),
 *   academicNeeds, neighborhood, preferredSchedule
 * Optional body fields:
 *   languagePreference, tutorGenderPreference, additionalRequirements
 *
 * Exact home/service address is intentionally excluded from initial requests.
 */
export async function submitTutoringRequest(payload) {
  const body = normalizeTutoringRequestValues(payload);
  return apiRequest('/requests', {
    method: 'POST',
    body,
  });
}
