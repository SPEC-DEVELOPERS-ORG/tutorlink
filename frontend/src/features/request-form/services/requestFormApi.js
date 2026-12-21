import { apiRequest } from '../../../services/apiClient';

function sanitizeOptionalText(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Builds the TutoringRequest submission payload matching
 * backend/src/modules/tutoring-requests/infrastructure/models/TutoringRequest.js.
 * Explicitly excludes serviceAddress — exact address is optional and added ONLY
 * after the arrangement reaches Accepted or Completion Pending status.
 */
export function buildTutoringRequestPayload(values) {
  const payload = {
    tutorId: typeof values?.tutorId === 'string' ? values.tutorId.trim() : values?.tutorId,
    learnerGradeLevel: values?.learnerGradeLevel ?? '',
    subjects: Array.isArray(values?.subjects) ? [...values.subjects] : [],
    academicNeeds: typeof values?.academicNeeds === 'string' ? values.academicNeeds.trim() : '',
    neighborhood: values?.neighborhood ?? '',
    preferredSchedule:
      typeof values?.preferredSchedule === 'string' ? values.preferredSchedule.trim() : '',
  };

  const languagePreference = sanitizeOptionalText(values?.languagePreference);
  if (languagePreference) {
    payload.languagePreference = languagePreference;
  }

  const genderPref = sanitizeOptionalText(values?.tutorGenderPreference);
  if (genderPref && genderPref !== 'No preference') {
    payload.tutorGenderPreference = genderPref;
  }

  const additionalRequirements = sanitizeOptionalText(values?.additionalRequirements);
  if (additionalRequirements) {
    payload.additionalRequirements = additionalRequirements;
  }

  return payload;
}

/**
 * ASSUMPTION: POST /api/v1/requests is not yet merged to staging (B5).
 * When a custom `request` runner is injected (tests), it receives `{ method, url, data }`.
 */
export async function submitTutoringRequest(values, request) {
  const payload = buildTutoringRequestPayload(values);
  if (typeof request === 'function') {
    const response = await request({
      method: 'POST',
      url: '/requests',
      data: payload,
    });
    if (response && response.success === false) {
      const error = new Error(response.code || 'GENERIC');
      error.code = response.code;
      error.errors = Array.isArray(response.errors) ? response.errors : [];
      throw error;
    }
    if (
      !response ||
      typeof response !== 'object' ||
      !Object.prototype.hasOwnProperty.call(response, 'data')
    ) {
      const error = new Error('INVALID_RESPONSE');
      error.code = 'INVALID_RESPONSE';
      throw error;
    }
    return response.data;
  }

  return apiRequest('/requests', {
    method: 'POST',
    body: payload,
  });
}
