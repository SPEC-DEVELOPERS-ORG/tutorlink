import { t } from '../src/i18n';
import {
  hasRequestValidationErrors,
  validateTutoringRequest,
} from '../src/features/request-form/utils/validateTutoringRequest';

const reference = {
  gradeLevels: ['Grade 7-8', 'Grade 9-10'],
  subjects: ['Mathematics', 'English', 'Physics'],
  neighborhoods: ['Bossa Addis Ketema', 'Jiren'],
};

const validValues = {
  tutorId: 'tutor-1',
  learnerGradeLevel: 'Grade 9-10',
  subjects: ['Mathematics', 'Physics'],
  academicNeeds: 'Algebra and mechanics exam prep',
  neighborhood: 'Jiren',
  preferredSchedule: 'Weekday Afternoons',
};

describe('validateTutoringRequest', () => {
  it('accepts valid request values', () => {
    const errors = validateTutoringRequest(validValues, reference);
    expect(errors).toEqual({});
    expect(hasRequestValidationErrors(errors)).toBe(false);
  });

  it('requires all mandatory fields including at least one subject', () => {
    const errors = validateTutoringRequest(
      {
        tutorId: '',
        learnerGradeLevel: null,
        subjects: [],
        academicNeeds: '   ',
        neighborhood: null,
        preferredSchedule: '',
      },
      reference,
    );

    expect(errors).toEqual({
      tutorId: t('requestForm.validation.tutorRequired'),
      learnerGradeLevel: t('requestForm.validation.gradeRequired'),
      subjects: t('requestForm.validation.subjectsRequired'),
      academicNeeds: t('requestForm.validation.academicNeedsRequired'),
      neighborhood: t('requestForm.validation.neighborhoodRequired'),
      preferredSchedule: t('requestForm.validation.scheduleRequired'),
    });
    expect(hasRequestValidationErrors(errors)).toBe(true);
  });

  it('rejects grade levels, subjects, and neighborhoods outside reference lists', () => {
    const errors = validateTutoringRequest(
      {
        ...validValues,
        learnerGradeLevel: 'University',
        subjects: ['Unknown Subject'],
        neighborhood: 'Unknown Area',
      },
      reference,
    );

    expect(errors).toEqual({
      learnerGradeLevel: t('requestForm.validation.gradeInvalid'),
      subjects: t('requestForm.validation.subjectsInvalid'),
      neighborhood: t('requestForm.validation.neighborhoodInvalid'),
    });
  });
});
