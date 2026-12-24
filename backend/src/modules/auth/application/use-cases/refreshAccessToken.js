import AuthError from '../../domain/AuthError.js';

function toPublicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

export default function createRefreshAccessToken({
  userRepository,
  sessionRepository,
  accessTokens,
  refreshTokens,
  csrfTokens,
  clock = () => new Date(),
}) {
  return async function refreshAccessToken({ refreshToken, clientType }) {
    if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
      throw new AuthError({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'A valid refresh token is required.',
      });
    }

    const tokenHash = refreshTokens.hash(refreshToken);
    let session = await sessionRepository.findActiveByTokenHash(tokenHash, clock());
    if (!session) {
      throw new AuthError({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'A valid refresh token is required.',
      });
    }
    if (clientType && session.clientType !== clientType) {
      throw new AuthError({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'A valid refresh token is required.',
      });
    }

    let user = await userRepository.findById(session.userId);
    if (user?.status === 'suspended' && userRepository.reactivateExpiredSuspension) {
      user = await userRepository.reactivateExpiredSuspension(user.id, clock()) ?? user;
    }
    if (
      user &&
      (session.credentialVersion ?? 0) !== (user.credentialVersion ?? 0)
    ) {
      session = await sessionRepository.findActiveByTokenHash(tokenHash, clock());
      if (!session || (clientType && session.clientType !== clientType)) {
        throw new AuthError({
          code: 'INVALID_REFRESH_TOKEN',
          message: 'A valid refresh token is required.',
        });
      }
      user = await userRepository.findById(session.userId);
      if (user?.status === 'suspended' && userRepository.reactivateExpiredSuspension) {
        user = await userRepository.reactivateExpiredSuspension(user.id, clock()) ?? user;
      }
    }

    if (!user || user.status !== 'active') {
      await sessionRepository.revokeAllForUser(session.userId, clock());
      throw new AuthError({
        code: 'ACCOUNT_RESTRICTED',
        message: 'This account cannot refresh its session.',
      });
    }

    if ((session.credentialVersion ?? 0) !== (user.credentialVersion ?? 0)) {
      throw new AuthError({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'A valid refresh token is required.',
      });
    }

    const accessToken = await accessTokens.issue({
      userId: user.id,
      role: user.role,
      sessionId: session.id,
      issuedAt: clock(),
    });

    return {
      accessToken,
      refreshExpiresAt: session.expiresAt,
      csrfToken: session.clientType === 'dashboard'
        ? csrfTokens.create(refreshToken)
        : undefined,
      user: toPublicUser(user),
    };
  };
}
