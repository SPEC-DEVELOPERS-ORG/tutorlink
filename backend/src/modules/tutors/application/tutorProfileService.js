import TutorProfileError from '../domain/TutorProfileError.js';
import {
  tutorProfileAvailabilityFields,
  tutorProfileEditableFields,
  tutorProfileRateFields,
} from '../domain/tutorProfileFields.js';

function profileNotFound() {
  return new TutorProfileError({
    code: 'PROFILE_NOT_FOUND',
    message: 'Tutor profile not found.',
    statusCode: 404,
  });
}

function conflict() {
  return new TutorProfileError({
    code: 'CONFLICT',
    message: 'A tutor profile already exists.',
    statusCode: 409,
  });
}

function toValidationError(error) {
  const errors = Object.entries(error.errors ?? {}).map(([field, detail]) => ({
    field,
    message: detail?.message ?? 'Invalid value.',
  }));
  return new TutorProfileError({
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    statusCode: 400,
    errors: errors.length > 0
      ? errors
      : [{ field: 'body', message: 'Profile data is invalid.' }],
  });
}

function toNestedDto(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(
    fields
      .filter((field) => value[field] !== undefined)
      .map((field) => [field, value[field]]),
  );
}

function toTutorProfileDto(profile) {
  if (!profile) return null;

  const dto = {
    approvalStatus: profile.approvalStatus,
    credentialStatus: profile.credentialStatus,
  };

  for (const field of tutorProfileEditableFields) {
    if (profile[field] === undefined) continue;

    if (field === 'rates') {
      dto[field] = toNestedDto(profile[field], tutorProfileRateFields);
    } else if (field === 'availability' && Array.isArray(profile[field])) {
      dto[field] = profile[field].map((window) =>
        toNestedDto(window, tutorProfileAvailabilityFields),
      );
    } else if (Array.isArray(profile[field])) {
      dto[field] = profile[field].map((item) =>
        item && typeof item === 'object' ? { ...item } : item,
      );
    } else {
      dto[field] = profile[field];
    }
  }

  return dto;
}

export default function createTutorProfileService({ TutorProfile }) {
  async function getOwnProfile(userId) {
    const profile = await TutorProfile.findOne({ userId }).lean().exec();
    if (!profile) throw profileNotFound();
    return toTutorProfileDto(profile);
  }

  async function createOwnProfile(userId, profileData) {
    const existing = await TutorProfile.exists({ userId });
    if (existing) throw conflict();

    try {
      const profile = await TutorProfile.create({
        ...profileData,
        userId,
        approvalStatus: 'Draft',
      });
      return toTutorProfileDto(profile.toObject());
    } catch (error) {
      if (error?.code === 11000) throw conflict();
      if (error?.name === 'ValidationError') throw toValidationError(error);
      throw error;
    }
  }

  return { getOwnProfile, createOwnProfile };
}
