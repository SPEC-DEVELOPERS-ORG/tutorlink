import TutorProfileError from '../domain/TutorProfileError.js';
import { tutorProfileAvailabilityFields, tutorProfileRateFields } from '../domain/tutorProfileFields.js';
import {
  availabilityTimePattern,
  daysOfWeek,
  tutorCategories,
} from '../domain/tutorProfileValues.js';

export const materialFields = Object.freeze([
  'category', 'education', 'institution', 'picture', 'fullName',
]);
export const credentialFields = new Set(['category', 'education', 'institution']);
export const editableFields = Object.freeze([
  ...materialFields,
  'experienceYears', 'gender', 'description', 'subjects', 'gradeLevels', 'languages',
  'serviceAreas', 'availability', 'rates',
]);
const requiredFields = ['category', 'education', 'institution', 'experienceYears', 'subjects', 'gradeLevels', 'languages', 'serviceAreas', 'availability', 'rates'];

export function fail(code, message, statusCode = 400) {
  throw new TutorProfileError({ code, message, statusCode });
}

export function validateProfileInput(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('VALIDATION_FAILED', 'A JSON object is required.');
  const unknown = Object.keys(input).filter((key) => !editableFields.includes(key));
  if (unknown.length) throw new TutorProfileError({ code: 'VALIDATION_FAILED', message: 'Unsupported profile fields.', errors: unknown.map((field) => ({ field, message: 'This field is not accepted.' })) });
  if (!partial) {
    const missing = requiredFields.filter((field) => input[field] === undefined || input[field] === null || (typeof input[field] === 'string' && input[field].trim() === ''));
    if (missing.length) throw new TutorProfileError({ code: 'VALIDATION_FAILED', message: 'Required profile fields are missing.', errors: missing.map((field) => ({ field, message: 'This field is required.' })) });
  }
  for (const field of ['subjects', 'gradeLevels', 'languages', 'serviceAreas', 'availability']) {
    if (input[field] !== undefined && !Array.isArray(input[field])) fail('VALIDATION_FAILED', `${field} must be an array.`);
  }
  if (input.experienceYears !== undefined && (!Number.isInteger(input.experienceYears) || input.experienceYears < 0)) fail('VALIDATION_FAILED', 'experienceYears must be a non-negative integer.');
  if (input.rates !== undefined) {
    if (!input.rates || typeof input.rates !== 'object' || Array.isArray(input.rates)) {
      fail('VALIDATION_FAILED', 'rates must be an object.');
    }
    const errors = [];
    for (const [field, value] of Object.entries(input.rates)) {
      if (!tutorProfileRateFields.includes(field)) {
        errors.push({ field: `rates.${field}`, message: 'This field is not accepted.' });
      } else if (value === null) {
        errors.push({ field: `rates.${field}`, message: 'Null values are not accepted.' });
      } else if (field === 'amount' && (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)) {
        errors.push({ field: 'rates.amount', message: 'Must be a positive number.' });
      } else if (field !== 'amount' && typeof value !== 'string') {
        errors.push({ field: `rates.${field}`, message: 'This field must be a string.' });
      }
    }
    if (errors.length) {
      throw new TutorProfileError({ code: 'VALIDATION_FAILED', message: 'Invalid rates.', errors });
    }
  }
  if (input.availability !== undefined && Array.isArray(input.availability)) {
    const errors = [];
    input.availability.forEach((window, index) => {
      const prefix = `availability[${index}]`;
      if (!window || typeof window !== 'object' || Array.isArray(window)) {
        errors.push({ field: prefix, message: 'This value must be an object.' });
        return;
      }
      for (const [field, value] of Object.entries(window)) {
        if (!tutorProfileAvailabilityFields.includes(field)) {
          errors.push({ field: `${prefix}.${field}`, message: 'This field is not accepted.' });
        } else if (value === null) {
          errors.push({ field: `${prefix}.${field}`, message: 'Null values are not accepted.' });
        } else if (typeof value !== 'string') {
          errors.push({ field: `${prefix}.${field}`, message: 'This field must be a string.' });
        }
      }

      for (const field of tutorProfileAvailabilityFields) {
        if (window[field] === undefined) {
          errors.push({ field: `${prefix}.${field}`, message: 'This field is required.' });
        }
      }
      if (typeof window.dayOfWeek === 'string' && !daysOfWeek.includes(window.dayOfWeek)) {
        errors.push({ field: `${prefix}.dayOfWeek`, message: 'Must be a valid day of the week.' });
      }
      for (const field of ['startTime', 'endTime']) {
        if (typeof window[field] === 'string' && !availabilityTimePattern.test(window[field])) {
          errors.push({ field: `${prefix}.${field}`, message: 'Must use HH:mm format.' });
        }
      }
      if (
        typeof window.startTime === 'string' &&
        typeof window.endTime === 'string' &&
        availabilityTimePattern.test(window.startTime) &&
        availabilityTimePattern.test(window.endTime) &&
        window.endTime <= window.startTime
      ) {
        errors.push({ field: `${prefix}.endTime`, message: 'Must be later than startTime.' });
      }
    });
    if (errors.length) {
      throw new TutorProfileError({ code: 'VALIDATION_FAILED', message: 'Invalid availability.', errors });
    }
  }
  for (const field of ['category', 'education', 'institution', 'picture', 'fullName', 'gender', 'description']) {
    if (input[field] !== undefined && typeof input[field] !== 'string') fail('VALIDATION_FAILED', `${field} must be a string.`);
  }
  if (input.category !== undefined && !tutorCategories.includes(input.category)) {
    fail('VALIDATION_FAILED', `category must be one of: ${tutorCategories.join(', ')}.`);
  }
}

export function profileSnapshot(profile) {
  const result = {};
  for (const field of editableFields) if (profile[field] !== undefined) result[field] = profile[field];
  result.ratingAvg = profile.ratingAvg ?? 0;
  result.ratingCount = profile.ratingCount ?? 0;
  return result;
}

export function validateForSubmission(profile, hasDocuments) {
  const errors = requiredFields.filter((field) => profile[field] === undefined || profile[field] === null || (typeof profile[field] === 'string' && profile[field].trim() === '') || (Array.isArray(profile[field]) && !profile[field].length));
  if (!hasDocuments) errors.push('supportingDocuments');
  if (errors.length) throw new TutorProfileError({ code: 'PROFILE_INCOMPLETE', message: 'Complete required profile information and submit at least one supporting document.', errors: errors.map((field) => ({ field, message: 'This field is required before submission.' })) });
}
