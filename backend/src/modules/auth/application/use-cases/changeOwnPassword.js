import AuthError from '../../domain/AuthError.js';

export default function createChangeOwnPassword({
  userRepository,
  passwordHasher,
  revokeSessions,
}) {
  return async function changeOwnPassword({
    userId,
    currentPassword,
    newPassword,
    currentSessionId,
  }) {
    const user = await userRepository.findPasswordCredentials(userId);
    if (!user || user.status !== 'active') {
      throw new AuthError({
        code: 'ACCOUNT_RESTRICTED',
        message: 'This account cannot change its password.',
      });
    }

    if (!(await passwordHasher.verify(user.passwordHash, currentPassword))) {
      throw new AuthError({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'The current password is incorrect.',
      });
    }

    if (await passwordHasher.verify(user.passwordHash, newPassword)) {
      throw new AuthError({
        code: 'PASSWORD_REUSE_NOT_ALLOWED',
        message: 'Choose a password different from the current password.',
      });
    }

    const passwordHash = await passwordHasher.hash(newPassword);
    const updatedUser = await userRepository.updatePassword(userId, passwordHash);
    if (!updatedUser) {
      throw new AuthError({
        code: 'USER_NOT_FOUND',
        message: 'The requested account was not found.',
      });
    }

    const revokedSessionCount = await revokeSessions({
      userId,
      currentSessionId,
      credentialVersion: updatedUser.credentialVersion,
    });

    return {
      passwordChanged: true,
      mustChangePassword: false,
      revokedSessionCount,
    };
  };
}
