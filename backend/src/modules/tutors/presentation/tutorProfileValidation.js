import TutorProfileError from '../domain/TutorProfileError.js';
import {
  tutorProfileAvailabilityFields,
  tutorProfileEditableFields,
  tutorProfileRateFields,
} from '../domain/tutorProfileFields.js';

const editableFields = new Set(tutorProfileEditableFields);
const rateFields = new Set(tutorProfileRateFields);
const availabilityWindowFields = new Set(tutorProfileAvailabilityFields);

function validationError(errors) {
  return new TutorProfileError({
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    statusCode: 400,
    errors,
  });
}

function addNestedObjectErrors(value, allowedFields, fieldPath, errors) {
  if (value === null) {
    errors.push({ field: fieldPath, message: 'Null values are not accepted.' });
    return;
  }
  if (typeof value !== 'object' || Array.isArray(value)) return;

  for (const [field, nestedValue] of Object.entries(value)) {
    const nestedPath = `${fieldPath}.${field}`;
    if (!allowedFields.has(field)) {
      errors.push({ field: nestedPath, message: 'This field is not accepted.' });
    } else if (nestedValue === null) {
      errors.push({ field: nestedPath, message: 'Null values are not accepted.' });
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

    if (field === 'rates') {
      addNestedObjectErrors(value, rateFields, field, errors);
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
        addNestedObjectErrors(value, availabilityWindowFields, field, errors);
      }
    }
  }

  if (errors.length > 0) throw validationError(errors);
  return body;
}
