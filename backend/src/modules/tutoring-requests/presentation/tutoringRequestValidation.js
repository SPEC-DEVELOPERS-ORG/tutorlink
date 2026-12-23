import TutoringRequestError from '../domain/TutoringRequestError.js';

const MAX_REQUEST_PAGE_SIZE = 50;

function invalidPagination(field) {
  throw new TutoringRequestError({
    code: 'VALIDATION_FAILED',
    message: field === 'limit'
      ? `Page limit must be a positive integer no greater than ${MAX_REQUEST_PAGE_SIZE}.`
      : 'Page must be a positive integer.',
    statusCode: 400,
    errors: [{
      field,
      message: field === 'limit'
        ? `Use a positive integer no greater than ${MAX_REQUEST_PAGE_SIZE}.`
        : 'Use a positive integer.',
    }],
  });
}

function parsePositiveInteger(value, field, defaultValue, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) invalidPagination(field);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) invalidPagination(field);
  return parsed;
}

export function validateRequestListQuery(query) {
  const unsupported = Object.keys(query).find((key) => !['page', 'limit'].includes(key));
  if (unsupported) invalidPagination(unsupported);
  const pagination = {
    page: parsePositiveInteger(query.page, 'page', 1),
    limit: parsePositiveInteger(query.limit, 'limit', 20, MAX_REQUEST_PAGE_SIZE),
  };
  if (!Number.isSafeInteger((pagination.page - 1) * pagination.limit)) invalidPagination('page');
  return pagination;
}

export { MAX_REQUEST_PAGE_SIZE };
