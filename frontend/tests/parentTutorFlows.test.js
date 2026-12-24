import { buildTutorSearchParams } from '../src/features/search/services/searchApi';
import {
  validateLoginForm,
  validateRegisterForm,
  validateChangePassword,
  validateTutorProfile,
} from '../src/utils/validators';

describe('H2 parent and tutor authentication flows', () => {
  test('includes preferred schedule, keyword, and pagination in tutor search', () => {
    expect(buildTutorSearchParams({
      schedule: 'Weekends', query: 'Mathematics', page: 2, limit: 10,
    })).toBe('schedule=Weekends&query=Mathematics&page=2&limit=10');
  });

  test('login validates Ethiopian phone and password', () => {
    expect(validateLoginForm('', '')).toMatchObject({
      phoneNumber: expect.any(String),
      password: expect.any(String),
    });
  });

  test('registration validates name, phone, password, and confirmation', () => {
    expect(validateRegisterForm({
      fullName: '',
      phoneNumber: '',
      password: '',
      confirmPassword: '',
    })).toMatchObject({
      fullName: expect.any(String),
      phoneNumber: expect.any(String),
      password: expect.any(String),
      confirmPassword: expect.any(String),
    });
  });

  test('password change rejects mismatch and empty confirmation', () => {
    expect(validateChangePassword({
      currentPassword: 'old-password',
      newPassword: 'new-password',
      confirmPassword: '',
    })).toEqual({
      confirmPassword: 'Confirm your new password.',
    });

    expect(validateChangePassword({
      currentPassword: 'old-password',
      newPassword: 'new-password',
      confirmPassword: 'different-password',
    })).toEqual({
      confirmPassword: 'Passwords do not match.',
    });
  });

  test('tutor profile requires category and core profile details', () => {
    const errors = validateTutorProfile({
      category: '',
      neighborhood: '',
      subjects: [],
      gradeLevels: [],
      languages: [],
      availability: [],
      hourlyRateEtb: '',
      education: '',
      institution: '',
      experienceYears: '',
      bio: '',
    });

    expect(errors.category).toBeTruthy();
    expect(errors.neighborhood).toBeTruthy();
    expect(errors.subjects).toBeTruthy();
  });
});
