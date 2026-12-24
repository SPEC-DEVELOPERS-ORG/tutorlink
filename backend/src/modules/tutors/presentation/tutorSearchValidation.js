import TutorProfileError from '../domain/TutorProfileError.js';
import { daysOfWeek } from '../infrastructure/models/TutorProfile.js';

const allowedFields = new Set([
  'subject',
  'gradeLevel',
  'neighborhood',
  'language',
  'gender',
  'query',
  'schedule',
  'minRate',
  'maxRate',
  'dayOfWeek',
  'startTime',
  'endTime',
  'sort',
  'page',
  'limit',
]);
const sorts = new Set(['rating', 'lowestPrice', 'highestPrice', 'experience']);
const schedules = new Set(['Weekday Mornings', 'Weekday Afternoons', 'Weekday Evenings', 'Weekends', 'Flexible']);
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function invalid(errors) {
  return new TutorProfileError({
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    statusCode: 400,
    errors,
  });
}

function numberParam(value, { minimum = 0, maximum = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined) return undefined;
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= minimum && number <= maximum ? number : null;
}

export function validateTutorSearchQuery(query) {
  const errors = [];
  for (const field of Object.keys(query)) {
    if (!allowedFields.has(field)) errors.push({ field, message: 'This query parameter is not accepted.' });
    else if (typeof query[field] !== 'string') errors.push({ field, message: 'This query parameter must be a single string value.' });
  }

  if (errors.length) throw invalid(errors);

  for (const field of ['subject', 'gradeLevel', 'neighborhood', 'language', 'gender', 'query']) {
    if (query[field] !== undefined && (!query[field].trim() || query[field].length > 100)) {
      errors.push({ field, message: 'This value must be a non-empty string of at most 100 characters.' });
    }
  }
  if (query.schedule !== undefined && !schedules.has(query.schedule)) {
    errors.push({ field: 'schedule', message: 'Choose a supported preferred schedule.' });
  }

  const minRate = numberParam(query.minRate);
  const maxRate = numberParam(query.maxRate);
  const page = numberParam(query.page, { minimum: 1, maximum: 1_000_000 });
  const limit = numberParam(query.limit, { minimum: 1, maximum: 50 });
  for (const [field, value] of [['minRate', minRate], ['maxRate', maxRate], ['page', page], ['limit', limit]]) {
    if (value === null) errors.push({ field, message: field === 'limit' ? 'Must be an integer from 1 to 50.' : 'Must be a valid positive number.' });
    if (value !== null && value !== undefined && ['page', 'limit'].includes(field) && !Number.isInteger(value)) {
      errors.push({ field, message: 'Must be an integer.' });
    }
  }
  if (minRate !== undefined && maxRate !== undefined && minRate !== null && maxRate !== null && minRate > maxRate) {
    errors.push({ field: 'minRate', message: 'Must not be greater than maxRate.' });
  }
  if (query.sort !== undefined && !sorts.has(query.sort)) {
    errors.push({ field: 'sort', message: 'Sort must be rating, lowestPrice, highestPrice, or experience.' });
  }

  const availabilityFields = ['dayOfWeek', 'startTime', 'endTime'];
  const hasAvailability = availabilityFields.some((field) => query[field] !== undefined);
  if (hasAvailability) {
    if (!daysOfWeek.includes(query.dayOfWeek)) errors.push({ field: 'dayOfWeek', message: 'A valid day of the week is required for availability filtering.' });
    for (const field of ['startTime', 'endTime']) {
      if (!timePattern.test(query[field] ?? '')) errors.push({ field, message: 'A time in HH:mm format is required for availability filtering.' });
    }
    if (query.startTime && query.endTime && query.endTime <= query.startTime) {
      errors.push({ field: 'endTime', message: 'Must be later than startTime.' });
    }
  }

  if (errors.length) throw invalid(errors);
  return {
    ...Object.fromEntries(['subject', 'gradeLevel', 'neighborhood', 'language', 'gender', 'query', 'schedule', 'dayOfWeek', 'startTime', 'endTime', 'sort'].filter((field) => query[field] !== undefined).map((field) => [field, query[field]?.trim?.() ?? query[field]])),
    ...(minRate !== undefined ? { minRate } : {}),
    ...(maxRate !== undefined ? { maxRate } : {}),
    page: page ?? 1,
    limit: limit ?? 10,
  };
}
