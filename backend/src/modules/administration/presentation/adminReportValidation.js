import AdministrationError from '../domain/AdministrationError.js';
import reportStatuses from '../domain/reportStatus.js';

const targetTypes = new Set(['user', 'review']);

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

export function reportListFilters(query) {
  const allowed = new Set(['page', 'limit', 'status', 'handlingLevel', 'targetType']);
  if (Object.keys(query).some((key) => !allowed.has(key))) {
    throw invalid('The query contains unsupported filters.');
  }
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 25 : Number(query.limit);
  if (!Number.isSafeInteger(page) || page < 1) throw invalid('page must be a positive integer.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw invalid('limit must be an integer between 1 and 100.');
  }
  if (query.status !== undefined && !reportStatuses.includes(query.status)) {
    throw invalid('status is invalid.');
  }
  if (query.handlingLevel !== undefined) {
    const handlingLevel = Number(query.handlingLevel);
    if (![1, 2, 3].includes(handlingLevel)) throw invalid('handlingLevel is invalid.');
    query = { ...query, handlingLevel };
  }
  if (query.targetType !== undefined && !targetTypes.has(query.targetType)) {
    throw invalid('targetType is invalid.');
  }
  return {
    page,
    limit,
    status: query.status,
    handlingLevel: query.handlingLevel,
    targetType: query.targetType,
  };
}

export function reportDecisionBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('A report decision body is required.');
  }
  if (Object.keys(body).some((key) => !['status', 'reason'].includes(key))) {
    throw invalid('The body contains unsupported fields.');
  }
  if (!['Under Review', 'Resolved', 'Dismissed'].includes(body.status)) {
    throw invalid('status must be Under Review, Resolved, or Dismissed.');
  }
  if (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.trim().length > 1000) {
    throw invalid('A decision reason of 1 to 1000 characters is required.');
  }
  return { status: body.status, reason: body.reason.trim() };
}
