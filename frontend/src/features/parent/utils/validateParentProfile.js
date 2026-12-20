import { parentStrings } from '../constants/parentStrings';

const { validation } = parentStrings;

function isOption(value, options) {
  return Array.isArray(options) && options.includes(value);
}

export function validateParentProfile(values, referenceData) {
  const fieldErrors = {};
  const gradeLevels = referenceData?.gradeLevels ?? [];
  const subjectOptions = referenceData?.subjects ?? [];
  const neighborhoods = referenceData?.neighborhoods ?? [];

  const learnerGrade = values?.learnerGrade ?? '';
  if (!learnerGrade) {
    fieldErrors.learnerGrade = validation.gradeRequired;
  } else if (!isOption(learnerGrade, gradeLevels)) {
    fieldErrors.learnerGrade = validation.gradeInvalid;
  }

  const subjects = Array.isArray(values?.subjects) ? values.subjects : [];
  if (subjects.length === 0) {
    fieldErrors.subjects = validation.subjectsRequired;
  } else if (!subjects.every((subject) => isOption(subject, subjectOptions))) {
    fieldErrors.subjects = validation.subjectsInvalid;
  }

  const neighborhood = values?.neighborhood ?? '';
  if (!neighborhood) {
    fieldErrors.neighborhood = validation.neighborhoodRequired;
  } else if (!isOption(neighborhood, neighborhoods)) {
    fieldErrors.neighborhood = validation.neighborhoodInvalid;
  }

  return fieldErrors;
}

export function hasValidationErrors(fieldErrors) {
  return Boolean(fieldErrors && Object.keys(fieldErrors).length > 0);
}
