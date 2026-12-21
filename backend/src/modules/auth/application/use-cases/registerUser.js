import AuthError from '../../domain/AuthError.js';
import {
  isCanonicalPhoneNumber,
  normalizePhoneNumber,
} from '../../domain/phoneNumber.js';

const publicRegistrationRoles = new Set(['parent', 'tutor']);

function toPublicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
  };
}

function isDuplicatePhoneError(error) {
  return error?.code === 11000 &&
    (error.keyPattern?.phoneNumber === 1 || error.keyValue?.phoneNumber != null);
}

export default function createRegisterUser({ userRepository, passwordHasher }) {
  return async function registerUser({ fullName, phoneNumber, password, role }) {
    const normalizedName = typeof fullName === 'string' ? fullName.trim() : '';
    const normalizedPhone = normalizePhoneNumber(phoneNumber);

    if (!normalizedName || typeof password !== 'string' || password.length === 0) {
      throw new AuthError({
        code: 'VALIDATION_FAILED',
        message: 'Full name, phone number, password, and role are required.',
      });
    }

    if (!publicRegistrationRoles.has(role)) {
      throw new AuthError({
        code: 'PUBLIC_ROLE_NOT_ALLOWED',
        message: 'Public registration is available for parents and tutors only.',
      });
    }

    if (!isCanonicalPhoneNumber(normalizedPhone)) {
      throw new AuthError({
        code: 'INVALID_PHONE_NUMBER',
        message: 'A valid Ethiopian mobile number is required.',
      });
    }

    if (await userRepository.findByPhoneNumber(normalizedPhone)) {
      throw new AuthError({
        code: 'PHONE_NUMBER_ALREADY_REGISTERED',
        message: 'An account already uses this phone number.',
      });
    }

    const passwordHash = await passwordHasher.hash(password);

    try {
      const user = await userRepository.create({
        fullName: normalizedName,
        phoneNumber: normalizedPhone,
        passwordHash,
        role,
        status: 'active',
        mustChangePassword: false,
      });
      return toPublicUser(user);
    } catch (error) {
      if (isDuplicatePhoneError(error)) {
        throw new AuthError({
          code: 'PHONE_NUMBER_ALREADY_REGISTERED',
          message: 'An account already uses this phone number.',
        });
      }
      throw error;
    }
  };
}
