import AuthError from '../../domain/AuthError.js';

export default function authorizeRoles(...allowedRoles) {
  return function authorizeRole(request, response, next) {
    if (!request.auth) {
      return next(
        new AuthError({
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        }),
      );
    }

    if (!allowedRoles.includes(request.auth.role)) {
      return next(
        new AuthError({
          code: 'FORBIDDEN',
          message: 'You do not have permission to perform this action.',
        }),
      );
    }

    return next();
  };
}
