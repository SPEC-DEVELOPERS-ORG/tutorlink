import AuthError from '../../domain/AuthError.js';
import {
  isCanonicalPhoneNumber,
  normalizePhoneNumber,
} from '../../domain/phoneNumber.js';

function toPublicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}

export default function createLoginUser({
  userRepository,
  sessionRepository,
  passwordHasher,
  accessTokens,
  refreshTokens,
  csrfTokens,
  refreshLifetimeMs,
  clock = () => new Date(),
}) {
  return async function loginUser({ phoneNumber, password, clientType }) {
    const normalizedPhone = normalizePhoneNumber(phoneNumber);
    if (
      !isCanonicalPhoneNumber(normalizedPhone) ||
      typeof password !== 'string' ||
      password.length === 0
    ) {
      throw new AuthError({
        code: 'INVALID_CREDENTIALS',
        message: 'Phone number or password is incorrect.',
      });
    }

    let user = await userRepository.findByPhoneNumber(normalizedPhone);
    const passwordMatches = user
      ? await passwordHasher.verify(user.passwordHash, password)
      : await passwordHasher.verifyDummy(password);

    if (!passwordMatches) {
      throw new AuthError({
        code: 'INVALID_CREDENTIALS',
        message: 'Phone number or password is incorrect.',
      });
    }

    if (user.status === 'suspended' && userRepository.reactivateExpiredSuspension) {
      user = await userRepository.reactivateExpiredSuspension(user.id, clock()) ?? user;
    }

    if (user.status !== 'active') {
      throw new AuthError({
        code: 'ACCOUNT_RESTRICTED',
        message: 'This account cannot sign in.',
      });
    }

    const refreshToken = refreshTokens.create();
    const refreshTokenHash = refreshTokens.hash(refreshToken);
    const createdAt = clock();
    const expiresAt = new Date(createdAt.getTime() + refreshLifetimeMs);
    const session = await sessionRepository.create({
      userId: user.id,
      refreshTokenHash,
      credentialVersion: user.credentialVersion ?? 0,
      clientType,
      expiresAt,
    });
    const accessToken = await accessTokens.issue({
      userId: user.id,
      role: user.role,
      sessionId: session.id,
      issuedAt: createdAt,
    });
    const csrfToken = clientType === 'dashboard'
      ? csrfTokens.create(refreshToken)
      : undefined;

    return {
      accessToken,
      refreshToken,
      refreshExpiresAt: expiresAt,
      csrfToken,
      user: toPublicUser(user),
    };
  };
}
