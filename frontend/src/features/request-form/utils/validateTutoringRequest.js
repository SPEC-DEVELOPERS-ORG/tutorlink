import { t } from '../../../i18n';

/**
 * Validates parent tutoring-request fields against the B5 contract:
 * Required: tutorId, learnerGradeLevel, subjects (non-empty array),
 *           academicNeeds, neighborhood, preferredSchedule.
 * Optional: languagePreference, tutorGenderPreference, additionalRequirements.
 *
 * Exact home/service address is intentionally excluded from the initial request.
 */
export function validateTutoringRequest(values, referenceOptions = {}) {
  const errors = {};
  const gradeLevels = Array.isArray(referenceOptions.gradeLevels)
    ? referenceOptions.gradeLevels
    : [];
  const subjects = Array.isArray(referenceOptions.subjects) ? referenceOptions.subjects : [];
  const neighborhoods = Array.isArray(referenceOptions.neighborhoods)
    ? referenceOptions.neighborhoods
    : [];

  const tutorId = typeof values?.tutorId === 'string' ? values.tutorId.trim() : '';
  if (!tutorId) {
    errors.tutorId = t('requestForm.validation.tutorRequired');
  }

  const grade =
    typeof values?.learnerGradeLevel === 'string' ? values.learnerGradeLevel.trim() : '';
  if (!grade) {
    errors.learnerGradeLevel = t('requestForm.validation.gradeRequired');
  } else if (gradeLevels.length > 0 && !gradeLevels.includes(grade)) {
    errors.learnerGradeLevel = t('requestForm.validation.gradeInvalid');
  }

  const selectedSubjects = Array.isArray(values?.subjects) ? values.subjects : [];
  const validSubjects = selectedSubjects
    .filter((subject) => typeof subject === 'string')
    .map((subject) => subject.trim())
    .filter(Boolean);

  if (validSubjects.length === 0) {
    errors.subjects = t('requestForm.validation.subjectsRequired');
  } else if (
    subjects.length > 0 &&
    validSubjects.some((subject) => !subjects.includes(subject))
  ) {
    errors.subjects = t('requestForm.validation.subjectsInvalid');
  }

  const academicNeeds =
    typeof values?.academicNeeds === 'string' ? values.academicNeeds.trim() : '';
  if (!academicNeeds) {
    errors.academicNeeds = t('requestForm.validation.academicNeedsRequired');
  }

  const neighborhood =
    typeof values?.neighborhood === 'string' ? values.neighborhood.trim() : '';
  if (!neighborhood) {
    errors.neighborhood = t('requestForm.validation.neighborhoodRequired');
  } else if (neighborhoods.length > 0 && !neighborhoods.includes(neighborhood)) {
    errors.neighborhood = t('requestForm.validation.neighborhoodInvalid');
  }

  const schedule =
    typeof values?.preferredSchedule === 'string' ? values.preferredSchedule.trim() : '';
  if (!schedule) {
    errors.preferredSchedule = t('requestForm.validation.scheduleRequired');
  }

  return errors;
}

/**
 * Returns a clean B5-compatible request payload without empty optional fields
 * and without any exact service address.
 */
export function normalizeTutoringRequestValues(values = {}) {
  const payload = {
    tutorId: typeof values.tutorId === 'string' ? values.tutorId.trim() : '',
    learnerGradeLevel:
      typeof values.learnerGradeLevel === 'string' ? values.learnerGradeLevel.trim() : '',
    subjects: Array.isArray(values.subjects)
      ? Array.from(
          new Set(
            values.subjects
              .filter((item) => typeof item === 'string')
              .map((item) => item.trim())
              .filter(Boolean),
          ),
        )
      : [],
    academicNeeds: typeof values.academicNeeds === 'string' ? values.academicNeeds.trim() : '',
    neighborhood: typeof values.neighborhood === 'string' ? values.neighborhood.trim() : '',
    preferredSchedule:
      typeof values.preferredSchedule === 'string' ? values.preferredSchedule.trim() : '',
  };

  for (const field of ['languagePreference', 'tutorGenderPreference', 'additionalRequirements']) {
    const raw = typeof values[field] === 'string' ? values[field].trim() : '';
    if (raw) {
      payload[field] = raw;
    }
  }

  return payload;
}

export function hasRequestValidationErrors(errors) {
  return Object.keys(errors || {}).length > 0;
}
