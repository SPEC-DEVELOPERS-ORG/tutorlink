import AdministrationError from '../domain/AdministrationError.js';

function invalid(message) {
  throw new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

export function reviewModerationBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    invalid('A review moderation body is required.');
  }
  if (Object.keys(body).some((field) => !['status', 'reason'].includes(field))) {
    invalid('The body contains unsupported fields.');
  }
  if (!['Visible', 'Hidden'].includes(body.status)) {
    invalid('status must be Visible or Hidden.');
  }
  if (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.trim().length > 1000) {
    invalid('A moderation reason of 1 to 1000 characters is required.');
  }
  return { status: body.status, reason: body.reason.trim() };
}
