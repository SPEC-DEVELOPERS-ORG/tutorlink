import { t } from '../../../i18n';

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
  if (selectedSubjects.length === 0) {
    errors.subjects = t('requestForm.validation.subjectsRequired');
  } else if (
    subjects.length > 0 &&
    selectedSubjects.some((subject) => !subjects.includes(subject))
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

export function hasRequestValidationErrors(errors) {
  return Object.keys(errors || {}).length > 0;
}
