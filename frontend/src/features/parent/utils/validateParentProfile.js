import { t } from '../../../i18n';

export function validateParentProfile(values, options = {}) {
  const errors = {};
  const gradeLevels = Array.isArray(options.gradeLevels) ? options.gradeLevels : [];
  const subjects = Array.isArray(options.subjects) ? options.subjects : [];
  const neighborhoods = Array.isArray(options.neighborhoods) ? options.neighborhoods : [];

  const grade = typeof values?.learnerGrade === 'string' ? values.learnerGrade.trim() : '';
  if (!grade) {
    errors.learnerGrade = t('parent.validation.gradeRequired');
  } else if (gradeLevels.length > 0 && !gradeLevels.includes(grade)) {
    errors.learnerGrade = t('parent.validation.gradeInvalid');
  }

  const selectedSubjects = Array.isArray(values?.subjects) ? values.subjects : [];
  if (selectedSubjects.length === 0) {
    errors.subjects = t('parent.validation.subjectsRequired');
  } else if (
    subjects.length > 0 &&
    selectedSubjects.some((subject) => !subjects.includes(subject))
  ) {
    errors.subjects = t('parent.validation.subjectsInvalid');
  }

  const neighborhood =
    typeof values?.neighborhood === 'string' ? values.neighborhood.trim() : '';
  if (!neighborhood) {
    errors.neighborhood = t('parent.validation.neighborhoodRequired');
  } else if (neighborhoods.length > 0 && !neighborhoods.includes(neighborhood)) {
    errors.neighborhood = t('parent.validation.neighborhoodInvalid');
  }

  return errors;
}
