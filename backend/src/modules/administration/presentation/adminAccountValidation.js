import AdministrationError from '../domain/AdministrationError.js';

const roles = new Set(['parent', 'tutor', 'administrator']);
const statuses = new Set(['active', 'suspended', 'deactivated']);

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

function accountId(value) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw invalid('A valid user ID is required.');
  }
  return value;
}

function listFilters(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 25 : Number(query.limit);
  if (!Number.isSafeInteger(page) || page < 1) throw invalid('page must be a positive integer.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw invalid('limit must be an integer between 1 and 100.');
  }
  if (query.role !== undefined && !roles.has(query.role)) throw invalid('role is invalid.');
  if (query.status !== undefined && !statuses.has(query.status)) throw invalid('status is invalid.');
  if (query.q !== undefined && (typeof query.q !== 'string' || query.q.trim().length > 100)) {
    throw invalid('q must contain at most 100 characters.');
  }
  return {
    page,
    limit,
    role: query.role,
    status: query.status,
    query: typeof query.q === 'string' ? query.q.trim() : undefined,
  };
}

function warningBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('A JSON object is required.');
  if (Object.keys(body).some((key) => key !== 'reason')) throw invalid('Only reason is accepted.');
  return { reason: body.reason };
}

function statusBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('A JSON object is required.');
  const allowed = new Set(['status', 'reason', 'suspendedUntil', 'expectedUpdatedAt']);
  if (Object.keys(body).some((key) => !allowed.has(key))) throw invalid('The request contains unsupported fields.');
  if (!statuses.has(body.status)) throw invalid('status is invalid.');
  if (typeof body.expectedUpdatedAt !== 'string' || Number.isNaN(new Date(body.expectedUpdatedAt).getTime())) {
    throw invalid('expectedUpdatedAt must be a valid ISO date string.');
  }
  if (body.suspendedUntil !== undefined && (
    typeof body.suspendedUntil !== 'string' || Number.isNaN(new Date(body.suspendedUntil).getTime())
  )) {
    throw invalid('suspendedUntil must be a valid ISO date string.');
  }
  return {
    status: body.status,
    reason: body.reason,
    suspendedUntil: body.suspendedUntil === undefined ? undefined : new Date(body.suspendedUntil),
    expectedUpdatedAt: new Date(body.expectedUpdatedAt),
  };
}

export { accountId, listFilters, statusBody, warningBody };
