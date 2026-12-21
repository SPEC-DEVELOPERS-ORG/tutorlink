export default function createLogoutUser({ sessionRepository, refreshTokens }) {
  return async function logoutUser({ refreshToken }) {
    if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
      return 0;
    }

    return sessionRepository.revokeByTokenHash(refreshTokens.hash(refreshToken));
  };
}
