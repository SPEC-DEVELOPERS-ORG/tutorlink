import { mockParentRequest } from './parentApi.mock';

function defaultRequest(config) {
  return mockParentRequest(config);
}

function unwrapEnvelope(response) {
  if (response && response.success === false) {
    const error = new Error(response.message || response.code || 'REQUEST_FAILED');
    error.code = response.code;
    error.errors = Array.isArray(response.errors) ? response.errors : [];
    error.envelope = response;
    throw error;
  }

  if (!response || typeof response !== 'object' || !Object.prototype.hasOwnProperty.call(response, 'data')) {
    const error = new Error('INVALID_RESPONSE');
    error.code = 'INVALID_RESPONSE';
    throw error;
  }

  return response.data;
}

export async function getReferenceData(request = defaultRequest) {
  const response = await request({ method: 'GET', url: '/reference' });
  return unwrapEnvelope(response);
}
