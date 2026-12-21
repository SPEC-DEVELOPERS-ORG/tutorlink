import AuthError from '../../domain/AuthError.js';
import {
  isCanonicalPhoneNumber,
  normalizePhoneNumber,
} from '../../domain/phoneNumber.js';

function validationFailure(errors) {
  return new AuthError({
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    errors,
  });
}

function validateBodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationFailure([{ field: 'body', message: 'A JSON object is required.' }]);
  }
}

function rejectUnknownFields(body, allowedFields) {
  const errors = Object.keys(body)
    .filter((field) => !allowedFields.includes(field))
    .map((field) => ({ field, message: 'This field is not accepted.' }));
  if (errors.length > 0) throw validationFailure(errors);
}

function requiredStringErrors(body, fields) {
  return fields
    .filter((field) => typeof body[field] !== 'string' || body[field].trim().length === 0)
    .map((field) => ({ field, message: 'This field is required.' }));
}

function validatePasswordLength(password, passwordPolicy) {
  const characterCount = Array.from(password).length;
  if (characterCount < passwordPolicy.minLength) {
    return {
      field: 'password',
      message: `Password must contain at least ${passwordPolicy.minLength} characters.`,
    };
  }
  if (characterCount > passwordPolicy.maxLength) {
    return {
      field: 'password',
      message: `Password must contain no more than ${passwordPolicy.maxLength} characters.`,
    };
  }
  return null;
}

function validatePasswordPolicy(passwordPolicy) {
  if (
    !Number.isSafeInteger(passwordPolicy?.minLength) ||
    passwordPolicy.minLength < 1 ||
    !Number.isSafeInteger(passwordPolicy?.maxLength) ||
    passwordPolicy.maxLength < passwordPolicy.minLength
  ) {
    throw new TypeError('A valid password policy must be configured.');
  }
}

export function validateRegistrationRequest(body, passwordPolicy) {
  validateBodyObject(body);
  validatePasswordPolicy(passwordPolicy);
  rejectUnknownFields(body, ['fullName', 'phoneNumber', 'password', 'role']);

  const errors = requiredStringErrors(body, ['fullName', 'phoneNumber', 'password', 'role']);
  const normalizedPhone = normalizePhoneNumber(body.phoneNumber);
  if (
    typeof body.phoneNumber === 'string' &&
    body.phoneNumber.trim().length > 0 &&
    !isCanonicalPhoneNumber(normalizedPhone)
  ) {
    errors.push({
      field: 'phoneNumber',
      message: 'A valid Ethiopian mobile number is required.',
    });
  }
  if (typeof body.password === 'string' && body.password.trim().length > 0) {
    const passwordError = validatePasswordLength(body.password, passwordPolicy);
    if (passwordError) errors.push(passwordError);
  }
  if (errors.length > 0) throw validationFailure(errors);

  return {
    fullName: body.fullName.trim(),
    phoneNumber: normalizedPhone,
    password: body.password,
    role: body.role,
  };
}

export function validateLoginRequest(body, passwordPolicy) {
  validateBodyObject(body);
  validatePasswordPolicy(passwordPolicy);
  rejectUnknownFields(body, ['phoneNumber', 'password']);

  const errors = requiredStringErrors(body, ['phoneNumber', 'password']);
  if (
    typeof body.password === 'string' &&
    Array.from(body.password).length > passwordPolicy.maxLength
  ) {
    errors.push({
      field: 'password',
      message: `Password must contain no more than ${passwordPolicy.maxLength} characters.`,
    });
  }
  if (errors.length > 0) throw validationFailure(errors);

  return {
    phoneNumber: body.phoneNumber,
    password: body.password,
  };
}

export function validatePasswordChangeRequest(body, passwordPolicy) {
  validateBodyObject(body);
  validatePasswordPolicy(passwordPolicy);
  rejectUnknownFields(body, ['currentPassword', 'newPassword']);

  const errors = requiredStringErrors(body, ['currentPassword', 'newPassword']);
  if (typeof body.newPassword === 'string' && body.newPassword.trim().length > 0) {
    const passwordError = validatePasswordLength(body.newPassword, passwordPolicy);
    if (passwordError) errors.push({ ...passwordError, field: 'newPassword' });
  }
  if (errors.length > 0) throw validationFailure(errors);

  return {
    currentPassword: body.currentPassword,
    newPassword: body.newPassword,
  };
}

export function validateRefreshRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AuthError({
      code: 'INVALID_REFRESH_TOKEN',
      message: 'A valid refresh token is required.',
    });
  }
  rejectUnknownFields(body, ['refreshToken']);

  if (typeof body.refreshToken !== 'string' || body.refreshToken.length === 0) {
    throw new AuthError({
      code: 'INVALID_REFRESH_TOKEN',
      message: 'A valid refresh token is required.',
    });
  }

  return { refreshToken: body.refreshToken };
}
