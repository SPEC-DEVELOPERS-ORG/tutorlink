import assert from 'node:assert/strict';
import test from 'node:test';

import {
  validateLoginRequest,
  validatePasswordChangeRequest,
  validateRegistrationRequest,
  validateRefreshRequest,
} from '../../src/modules/auth/presentation/validators/authRequests.js';
import {
  getAuthErrorHttpStatus,
  toAuthHttpError,
} from '../../src/modules/auth/presentation/errors/authErrorHttpStatus.js';

const passwordPolicy = { minLength: 12, maxLength: 128 };

test('registration request validation normalizes both local phone prefixes', () => {
  const parent = validateRegistrationRequest(
    {
      fullName: ' Parent Example ',
      phoneNumber: '0711111111',
      password: 'synthetic-password',
      role: 'parent',
    },
    passwordPolicy,
  );
  const tutor = validateRegistrationRequest(
    {
      fullName: 'Tutor Example',
      phoneNumber: '0911111111',
      password: 'synthetic-password',
      role: 'tutor',
    },
    passwordPolicy,
  );

  assert.equal(parent.phoneNumber, '+251711111111');
  assert.equal(tutor.phoneNumber, '+251911111111');
  assert.equal(parent.fullName, 'Parent Example');
});

test('registration rejects missing fields, invalid phones, and short passwords', () => {
  for (const body of [
    { fullName: '', phoneNumber: '', password: '', role: '' },
    {
      fullName: 'Parent Example',
      phoneNumber: '0811111111',
      password: 'synthetic-password',
      role: 'parent',
    },
    {
      fullName: 'Parent Example',
      phoneNumber: '0911111111',
      password: 'short',
      role: 'parent',
    },
  ]) {
    assert.throws(
      () => validateRegistrationRequest(body, passwordPolicy),
      (error) =>
        error.code === 'VALIDATION_FAILED' &&
        getAuthErrorHttpStatus(error) === 400 &&
        Array.isArray(error.errors),
    );
  }
});

test('registration rejects client-controlled fields', () => {
  assert.throws(
    () =>
      validateRegistrationRequest(
        {
          fullName: 'Admin Example',
          phoneNumber: '0911111111',
          password: 'synthetic-password',
          role: 'parent',
          status: 'active',
        },
        passwordPolicy,
      ),
    (error) => error.code === 'VALIDATION_FAILED',
  );
});

test('login rejects missing credentials with 400 but leaves password verification to the use case', () => {
  assert.throws(
    () => validateLoginRequest({ phoneNumber: '', password: '' }, passwordPolicy),
    (error) => getAuthErrorHttpStatus(error) === 400,
  );

  assert.deepEqual(
    validateLoginRequest(
      { phoneNumber: '0911111111', password: 'short' },
      passwordPolicy,
    ),
    { phoneNumber: '0911111111', password: 'short' },
  );
});

test('password-change request validation enforces current and new password fields', () => {
  assert.throws(
    () => validatePasswordChangeRequest({ currentPassword: 'old-password', newPassword: 'short' }, passwordPolicy),
    (error) => getAuthErrorHttpStatus(error) === 400,
  );
  assert.deepEqual(
    validatePasswordChangeRequest(
      { currentPassword: 'old-password', newPassword: 'new-synthetic-password' },
      passwordPolicy,
    ),
    { currentPassword: 'old-password', newPassword: 'new-synthetic-password' },
  );
});

test('password-change length errors identify the newPassword API field', () => {
  for (const newPassword of ['short', 'x'.repeat(129)]) {
    assert.throws(
      () => validatePasswordChangeRequest({ currentPassword: 'old-password', newPassword }, passwordPolicy),
      (error) =>
        error.code === 'VALIDATION_FAILED' &&
        error.errors.some((item) => item.field === 'newPassword'),
    );
  }
});

test('refresh requests with missing credentials return 401', () => {
  for (const body of [undefined, {}, { refreshToken: '' }]) {
    assert.throws(
      () => validateRefreshRequest(body),
      (error) => error.code === 'INVALID_REFRESH_TOKEN' && getAuthErrorHttpStatus(error) === 401,
    );
  }
});

test('unknown auth errors are converted to safe internal errors', () => {
  const mappedError = toAuthHttpError({
    name: 'AuthError',
    code: 'UNRECOGNIZED_INTERNAL_CODE',
    message: 'sensitive implementation detail',
  });

  assert.deepEqual(mappedError, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred.',
  });
});

test('password-change conflicts map to a 409 response', () => {
  const mappedError = toAuthHttpError({
    name: 'AuthError',
    code: 'PASSWORD_CHANGE_CONFLICT',
    message: 'The password change could not be completed.',
  });

  assert.equal(mappedError.statusCode, 409);
  assert.equal(mappedError.code, 'PASSWORD_CHANGE_CONFLICT');
});
