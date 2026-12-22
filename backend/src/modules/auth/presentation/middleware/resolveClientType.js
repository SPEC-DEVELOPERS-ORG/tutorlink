import AuthError from '../../domain/AuthError.js';

const supportedClientTypes = new Set(['mobile', 'dashboard']);

export default function resolveClientType(request) {
  const clientType = request.get('x-client-type')?.trim().toLowerCase();
  if (!supportedClientTypes.has(clientType)) {
    throw new AuthError({
      code: 'INVALID_CLIENT_TYPE',
      message: 'A supported client type is required.',
    });
  }

  return clientType;
}
