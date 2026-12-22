import TutorProfileError from '../domain/TutorProfileError.js';
import {
  tutorProfileAvailabilityFields,
  tutorProfileEditableFields,
  tutorProfileRateFields,
} from '../domain/tutorProfileFields.js';

const editableFields = new Set(tutorProfileEditableFields);
const rateFields = new Set(tutorProfileRateFields);
const availabilityWindowFields = new Set(tutorProfileAvailabilityFields);
const stringFields = new Set([
  'category',
  'education',
  'institution',
  'gender',
  'description',
]);
const stringArrayFields = new Set([
  'subjects',
  'gradeLevels',
  'languages',
  'serviceAreas',
]);

function validationError(errors) {
  return new TutorProfileError({
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    statusCode: 400,
    errors,
  });
}

function addNestedObjectErrors(
  value,
  allowedFields,
  fieldPath,
  errors,
  numberFields = new Set(),
) {
  if (value === null) {
    errors.push({ field: fieldPath, message: 'Null values are not accepted.' });
    return;
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    errors.push({ field: fieldPath, message: 'This field must be an object.' });
    return;
  }

  for (const [field, nestedValue] of Object.entries(value)) {
    const nestedPath = `${fieldPath}.${field}`;
    if (!allowedFields.has(field)) {
      errors.push({ field: nestedPath, message: 'This field is not accepted.' });
    } else if (nestedValue === null) {
      errors.push({ field: nestedPath, message: 'Null values are not accepted.' });
    } else if (numberFields.has(field)) {
      if (typeof nestedValue !== 'number' || !Number.isFinite(nestedValue)) {
        errors.push({ field: nestedPath, message: 'This field must be a number.' });
      }
    } else if (typeof nestedValue !== 'string') {
      errors.push({ field: nestedPath, message: 'This field must be a string.' });
    }
  }
}

export function validateTutorProfileCreate(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError([{ field: 'body', message: 'A JSON object is required.' }]);
  }

  const errors = [];
  for (const [field, value] of Object.entries(body)) {
    if (!editableFields.has(field)) {
      errors.push({ field, message: 'This field is not accepted.' });
      continue;
    }

    if (value === null) {
      errors.push({ field, message: 'Null values are not accepted.' });
      continue;
    }

    if (stringFields.has(field) && typeof value !== 'string') {
      errors.push({ field, message: 'This field must be a string.' });
    } else if (field === 'experienceYears') {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push({ field, message: 'This field must be a number.' });
      }
    } else if (stringArrayFields.has(field)) {
      if (
        !Array.isArray(value) ||
        value.some((item) => typeof item !== 'string')
      ) {
        errors.push({ field, message: 'This field must be an array of strings.' });
      }
    } else if (field === 'rates') {
      addNestedObjectErrors(
        value,
        rateFields,
        field,
        errors,
        new Set(['amount']),
      );
    } else if (field === 'availability') {
      if (Array.isArray(value)) {
        value.forEach((window, index) => {
          addNestedObjectErrors(
            window,
            availabilityWindowFields,
            `${field}[${index}]`,
            errors,
          );
        });
      } else {
        errors.push({ field, message: 'This field must be an array of objects.' });
        if (typeof value === 'object') {
          addNestedObjectErrors(value, availabilityWindowFields, field, errors);
        }
      }
    }
  }

  if (errors.length > 0) throw validationError(errors);
  return body;
}
