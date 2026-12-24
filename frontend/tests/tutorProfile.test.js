import { validateTutorProfile } from '../src/utils/validators';

describe('validateTutorProfile', () => {
  const validProfile = {
    category: 'UniversityGraduate',
    neighborhood: 'Jiren', subjects: ['Mathematics'], gradeLevels: ['Grade 9-10'],
    languages: ['English'], availability: ['Weekends'], hourlyRateEtb: '250',
    education: 'Bachelor degree', institution: 'Jimma University', experienceYears: '2', bio: 'I help learners build confidence.',
  };

  it('accepts a complete profile', () => {
    expect(validateTutorProfile(validProfile)).toEqual({});
  });

  it('reports missing required fields', () => {
    const errors = validateTutorProfile({ ...validProfile, subjects: [], hourlyRateEtb: '0' });
    expect(errors.subjects).toBeTruthy();
    expect(errors.hourlyRateEtb).toBeTruthy();
  });

  it('requires a tutor eligibility category', () => {
    const errors = validateTutorProfile({ ...validProfile, category: '' });
    expect(errors.category).toBeTruthy();
  });
});
