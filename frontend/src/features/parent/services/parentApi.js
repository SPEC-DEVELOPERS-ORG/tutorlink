import { mockParentRequest } from './parentApi.mock';

function defaultRequest(config) {
  return mockParentRequest(config);
}

function createEnvelopeError(envelope) {
  const error = new Error(envelope.message || envelope.code || 'REQUEST_FAILED');
  error.code = envelope.code;
  error.errors = Array.isArray(envelope.errors) ? envelope.errors : [];
  error.envelope = envelope;
  return error;
}

function unwrapEnvelope(response) {
  if (response && response.success === false) {
    throw createEnvelopeError(response);
  }

  if (!response || typeof response !== 'object' || !Object.prototype.hasOwnProperty.call(response, 'data')) {
    const error = new Error('INVALID_RESPONSE');
    error.code = 'INVALID_RESPONSE';
    throw error;
  }

  return response.data;
}

function getErrorStatus(error) {
  return error?.status ?? error?.response?.status;
}

export async function getParentProfile(request = defaultRequest) {
  try {
    const response = await request({ method: 'GET', url: '/parents/me' });
    return unwrapEnvelope(response) ?? null;
  } catch (error) {
    if (getErrorStatus(error) === 404) {
      return null;
    }
    throw error;
  }
}

export async function createParentProfile(payload, request = defaultRequest) {
  const response = await request({
    method: 'POST',
    url: '/parents/me',
    data: payload,
  });
  return unwrapEnvelope(response);
}

export async function updateParentProfile(payload, request = defaultRequest) {
  const response = await request({
    method: 'PATCH',
    url: '/parents/me',
    data: payload,
  });
  return unwrapEnvelope(response);
}
