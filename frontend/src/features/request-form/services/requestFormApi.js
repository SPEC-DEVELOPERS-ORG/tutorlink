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
    tutorId: typeof values?.tutorId === 'string' ? values.tutorId.trim() : '',
    learnerGradeLevel: values?.learnerGradeLevel ?? '',
    subjects: Array.isArray(values?.subjects) ? [...values.subjects] : [],
    academicNeeds: typeof values?.academicNeeds === 'string' ? values.academicNeeds.trim() : '',
    neighborhood: typeof values?.neighborhood === 'string' ? values.neighborhood.trim() : '',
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

export async function getRequestReferenceOptions() {
  const options = await apiRequest('/reference', { method: 'GET' });
  if (
    !options ||
    !Array.isArray(options.gradeLevels) ||
    !Array.isArray(options.subjects) ||
    !Array.isArray(options.neighborhoods)
  ) {
    const error = new Error('INVALID_RESPONSE');
    error.code = 'INVALID_RESPONSE';
    throw error;
  }

  return {
    gradeLevels: options.gradeLevels,
    subjects: options.subjects,
    neighborhoods: options.neighborhoods,
  };
}

export async function submitTutoringRequest(values) {
  return apiRequest('/requests', {
    method: 'POST',
    body: buildTutoringRequestPayload(values),
  });
}
