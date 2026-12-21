import AuthError from '../../domain/AuthError.js';

export default function createChangeOwnPassword({
  userRepository,
  passwordHasher,
  revokeSessions,
  withTransaction = async (work) => work(undefined),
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

    return withTransaction(async (transaction) => {
      const updatedUser = await userRepository.updatePassword(userId, passwordHash, {
        session: transaction,
        expectedCredentialVersion: user.credentialVersion,
      });
      if (!updatedUser) {
        throw new AuthError({
          code: 'PASSWORD_CHANGE_CONFLICT',
          message: 'The password changed while this request was being processed. Sign in again and retry.',
        });
      }

      const revokedSessionCount = await revokeSessions({
        userId,
        currentSessionId,
        credentialVersion: updatedUser.credentialVersion,
        ...(transaction ? { session: transaction } : {}),
      });

      return {
        passwordChanged: true,
        mustChangePassword: false,
        revokedSessionCount,
      };
    });
  };
}
