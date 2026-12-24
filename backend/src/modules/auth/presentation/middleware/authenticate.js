import AuthError from '../../domain/AuthError.js';

function readBearerToken(request) {
  const authorization = request.get('authorization');
  if (typeof authorization !== 'string') return null;

  const match = /^Bearer ([^\s]+)$/i.exec(authorization.trim());
  return match?.[1] ?? null;
}

function unauthorized() {
  return new AuthError({
    code: 'AUTHENTICATION_REQUIRED',
    message: 'A valid access token is required.',
  });
}

export default function createAuthenticate({
  accessTokens,
  userRepository,
  sessionRepository,
  clock = () => new Date(),
}) {
  return function authenticate({ allowMustChangePassword = false } = {}) {
    return async function authenticateRequest(request, response, next) {
      const rawAccessToken = readBearerToken(request);
      if (!rawAccessToken) return next(unauthorized());

      let claims;
      try {
        claims = await accessTokens.verify(rawAccessToken);
      } catch {
        return next(unauthorized());
      }

      if (!claims?.userId || !claims?.sessionId) return next(unauthorized());

      let session = await sessionRepository.findActiveById(claims.sessionId, clock());
      if (!session || session.userId !== claims.userId) return next(unauthorized());

      let user = await userRepository.findById(claims.userId);
      if (user?.status === 'suspended' && userRepository.reactivateExpiredSuspension) {
        user = await userRepository.reactivateExpiredSuspension(user.id, clock()) ?? user;
      }
      if (!user) return next(unauthorized());

      if ((session.credentialVersion ?? 0) !== (user.credentialVersion ?? 0)) {
        session = await sessionRepository.findActiveById(claims.sessionId, clock());
        user = await userRepository.findById(claims.userId);
        if (user?.status === 'suspended' && userRepository.reactivateExpiredSuspension) {
          user = await userRepository.reactivateExpiredSuspension(user.id, clock()) ?? user;
        }
        if (!session || session.userId !== claims.userId || !user) {
          return next(unauthorized());
        }
      }

      if ((session.credentialVersion ?? 0) !== (user.credentialVersion ?? 0)) {
        return next(unauthorized());
      }

      if (user.status !== 'active') {
        return next(
          new AuthError({
            code: 'ACCOUNT_RESTRICTED',
            message: 'This account cannot perform this action.',
          }),
        );
      }

      if (user.mustChangePassword && !allowMustChangePassword) {
        return next(
          new AuthError({
            code: 'PASSWORD_CHANGE_REQUIRED',
            message: 'Change your password before continuing.',
          }),
        );
      }

      request.auth = {
        userId: user.id,
        role: user.role,
        sessionId: session.id,
        mustChangePassword: user.mustChangePassword,
      };

      return next();
    };
  };
}
