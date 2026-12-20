import { parentStrings } from '../src/features/parent/constants/parentStrings';
import {
  hasValidationErrors,
  validateParentProfile,
} from '../src/features/parent/utils/validateParentProfile';

const referenceData = {
  gradeLevels: ['Grade 7-8', 'Grade 9-10'],
  subjects: ['Mathematics', 'English'],
  neighborhoods: ['Bossa', 'Jiren'],
};

describe('validateParentProfile', () => {
  it('requires grade level, subjects, and neighborhood', () => {
    const errors = validateParentProfile(
      { learnerGrade: null, subjects: [], neighborhood: null },
      referenceData,
    );

    expect(errors).toEqual({
      learnerGrade: parentStrings.validation.gradeRequired,
      subjects: parentStrings.validation.subjectsRequired,
      neighborhood: parentStrings.validation.neighborhoodRequired,
    });
    expect(hasValidationErrors(errors)).toBe(true);
  });

  it('rejects values that are not in the reference lists', () => {
    const errors = validateParentProfile(
      {
        learnerGrade: 'Grade 1',
        subjects: ['Mathematics', 'Chemistry'],
        neighborhood: 'Unknown Area',
      },
      referenceData,
    );

    expect(errors).toEqual({
      learnerGrade: parentStrings.validation.gradeInvalid,
      subjects: parentStrings.validation.subjectsInvalid,
      neighborhood: parentStrings.validation.neighborhoodInvalid,
    });
  });

  it('returns no errors for valid values', () => {
    const errors = validateParentProfile(
      {
        learnerGrade: 'Grade 9-10',
        subjects: ['Mathematics', 'English'],
        neighborhood: 'Bossa',
      },
      referenceData,
    );

    expect(errors).toEqual({});
    expect(hasValidationErrors(errors)).toBe(false);
  });

  it('handles missing reference data safely', () => {
    const errors = validateParentProfile(
      { learnerGrade: 'Grade 9-10', subjects: ['Mathematics'], neighborhood: 'Bossa' },
      null,
    );

    expect(errors).toEqual({
      learnerGrade: parentStrings.validation.gradeInvalid,
      subjects: parentStrings.validation.subjectsInvalid,
      neighborhood: parentStrings.validation.neighborhoodInvalid,
    });
  });
});
