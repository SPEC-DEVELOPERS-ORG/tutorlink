import { validateTutorProfile } from '../src/utils/validators';

describe('parent and tutor profile flow', () => {
  test('validates tutor category and teaching fields', () => {
    const errors = validateTutorProfile({
      category: '',
      neighborhood: '',
      subjects: [],
      gradeLevels: [],
      languages: [],
      availability: [],
      hourlyRateEtb: '',
      education: '',
      experienceYears: '',
      bio: '',
    });

    expect(errors.category).toBeTruthy();
    expect(errors.neighborhood).toBeTruthy();
    expect(errors.subjects).toBeTruthy();
  });
});