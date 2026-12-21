import {
  validateLoginForm,
  validateRegisterForm,
  validateChangePassword,
} from '../src/utils/validators';

describe('H2 parent and tutor authentication flows', () => {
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
});