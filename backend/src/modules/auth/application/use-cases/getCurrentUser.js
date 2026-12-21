import AuthError from '../../domain/AuthError.js';

export default function createGetCurrentUser({ userRepository }) {
  return async function getCurrentUser(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AuthError({
        code: 'USER_NOT_FOUND',
        message: 'The requested account was not found.',
      });
    }

    return {
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  };
}
