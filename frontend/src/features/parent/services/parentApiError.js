import { parentStrings } from '../constants/parentStrings';

const { errors: errorStrings } = parentStrings;

function getEnvelope(error) {
  if (error?.envelope && typeof error.envelope === 'object') return error.envelope;
  if (error?.response?.data && typeof error.response.data === 'object') return error.response.data;
  if (error && typeof error === 'object' && 'success' in error) return error;
  return null;
}

function getStatus(error) {
  return error?.status ?? error?.response?.status ?? null;
}

function getFieldErrors(envelope) {
  if (!envelope || !Array.isArray(envelope.errors)) return {};

  return envelope.errors.reduce((fieldErrors, item) => {
    if (!item || typeof item.field !== 'string' || typeof item.message !== 'string') {
      return fieldErrors;
    }
    if (!fieldErrors[item.field]) {
      fieldErrors[item.field] = item.message;
    }
    return fieldErrors;
  }, {});
}

function getMessageForStatus(status) {
  if (status === 401) return errorStrings.unauthorized;
  if (status === 403) return errorStrings.forbidden;
  if (status === 404) return errorStrings.notFound;
  if (status === 409) return errorStrings.conflict;
  if (status === 422) return errorStrings.validation;
  if (status >= 500) return errorStrings.server;
  return null;
}

function getMessageForCode(code) {
  if (!code) return null;
  if (code === 'VALIDATION_FAILED') return errorStrings.validation;
  if (code === 'UNAUTHORIZED' || code === 'UNAUTHENTICATED') return errorStrings.unauthorized;
  if (code === 'FORBIDDEN') return errorStrings.forbidden;
  if (code === 'NOT_FOUND') return errorStrings.notFound;
  if (code === 'CONFLICT') return errorStrings.conflict;
  if (code === 'INVALID_RESPONSE') return errorStrings.generic;
  return null;
}

function isNetworkError(error, envelope, status) {
  if (envelope || status) return false;
  if (!error || typeof error !== 'object') return false;
  if (error.code === 'ERR_NETWORK' || error.name === 'NetworkError') return true;

  const errorMessage = typeof error.message === 'string' ? error.message.toLowerCase() : '';
  if (errorMessage === 'network error') return true;

  return (
    error.name === 'TypeError' &&
    (errorMessage.includes('network request failed') ||
      errorMessage.includes('failed to fetch') ||
      errorMessage.includes('fetch failed'))
  );
}

export function normalizeParentApiError(error) {
  const envelope = getEnvelope(error);
  const status = getStatus(error);
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const fieldErrors = getFieldErrors(envelope);

  const message =
    getMessageForCode(code) ||
    getMessageForStatus(status) ||
    (isNetworkError(error, envelope, status) ? errorStrings.network : null) ||
    (typeof envelope?.message === 'string' && envelope.message.trim() ? envelope.message : null) ||
    errorStrings.generic;

  return {
    status,
    code,
    message,
    fieldErrors,
  };
}
