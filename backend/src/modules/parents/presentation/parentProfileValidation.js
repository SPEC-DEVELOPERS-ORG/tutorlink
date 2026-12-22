import ParentProfileError from '../domain/ParentProfileError.js';

const allowedFields = new Set(['learnerGrade', 'subjects', 'neighborhood']);

function validationError(errors) {
  return new ParentProfileError({
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    statusCode: 400,
    errors,
  });
}

export function validateParentProfileCreate(body) {
  return validateParentProfileBody(body, false);
}

export function validateParentProfilePatch(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError([{ field: 'body', message: 'A JSON object is required.' }]);
  }
  if (Object.keys(body).length === 0) {
    throw validationError([{ field: 'body', message: 'At least one field is required.' }]);
  }
  return validateParentProfileBody(body, false);
}

function validateParentProfileBody(body, requireOneField) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError([{ field: 'body', message: 'A JSON object is required.' }]);
  }

  const errors = [];
  for (const field of Object.keys(body)) {
    if (!allowedFields.has(field)) {
      errors.push({ field, message: 'This field is not accepted.' });
      continue;
    }

    if (body[field] === null) {
      errors.push({ field, message: 'Null values are not accepted.' });
      continue;
    }

    if (field === 'subjects') {
      if (
        !Array.isArray(body[field]) ||
        body[field].some((subject) => typeof subject !== 'string')
      ) {
        errors.push({ field, message: 'Subjects must be an array of strings.' });
      }
    } else if (typeof body[field] !== 'string') {
      errors.push({ field, message: 'This field must be a string.' });
    }
  }

  if (requireOneField && Object.keys(body).length === 0) {
    errors.push({ field: 'body', message: 'At least one field is required.' });
  }
  if (errors.length > 0) throw validationError(errors);

  return body;
}
