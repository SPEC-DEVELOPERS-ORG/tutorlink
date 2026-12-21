import AuthError from '../../domain/AuthError.js';

export default function requireResourceOwner(getResourceOwnerId) {
  return function authorizeResourceOwner(request, response, next) {
    if (!request.auth) {
      return next(
        new AuthError({
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        }),
      );
    }

    const resourceOwnerId = getResourceOwnerId(request);
    if (String(resourceOwnerId) !== request.auth.userId) {
      return next(
        new AuthError({
          code: 'RESOURCE_NOT_FOUND',
          message: 'The requested resource was not found.',
        }),
      );
    }

    return next();
  };
}
