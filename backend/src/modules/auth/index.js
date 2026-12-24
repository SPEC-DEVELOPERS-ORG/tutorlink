import AuthenticationSession from './infrastructure/models/AuthenticationSession.js';
import User from './infrastructure/models/User.js';
import { withDatabaseTransaction } from '../../config/database.js';
import AuthError from './domain/AuthError.js';
import createChangeOwnPassword from './application/use-cases/changeOwnPassword.js';
import createGetCurrentUser from './application/use-cases/getCurrentUser.js';
import createLoginUser from './application/use-cases/loginUser.js';
import createLogoutUser from './application/use-cases/logoutUser.js';
import createRefreshAccessToken from './application/use-cases/refreshAccessToken.js';
import createRegisterUser from './application/use-cases/registerUser.js';
import createRevokeUserSessions from './application/use-cases/revokeUserSessions.js';
import createManageAdministrativeAccounts from './application/use-cases/manageAdministrativeAccounts.js';
import { parseDurationMilliseconds } from './domain/duration.js';
import MongoAuthenticationSessionRepository from './infrastructure/repositories/MongoAuthenticationSessionRepository.js';
import MongoAuthUserRepository from './infrastructure/repositories/MongoAuthUserRepository.js';
import Argon2PasswordHasher from './infrastructure/security/Argon2PasswordHasher.js';
import CsrfTokenService from './infrastructure/security/CsrfTokenService.js';
import JwtAccessTokenService from './infrastructure/security/JwtAccessTokenService.js';
import {
  createRefreshToken,
  hashRefreshToken,
} from './infrastructure/security/refreshTokens.js';
import createAuthController from './presentation/controllers/AuthController.js';
import createAuthRoutes from './presentation/routes/authRoutes.js';
import createUserAccountRoutes from './presentation/routes/userAccountRoutes.js';
import createAuthenticate from './presentation/middleware/authenticate.js';
import createRateLimiter from './presentation/middleware/createRateLimiter.js';
import authorizeRoles from './presentation/middleware/authorizeRoles.js';
import requireResourceOwner from './presentation/middleware/requireResourceOwner.js';
import requireDashboardCsrf from './presentation/middleware/requireDashboardCsrf.js';
import {
  getAuthErrorHttpStatus,
  toAuthHttpError,
} from './presentation/errors/authErrorHttpStatus.js';

const defaultRateLimits = Object.freeze({
  login: Object.freeze({ windowMs: 15 * 60_000, limit: 10 }),
  registration: Object.freeze({ windowMs: 60 * 60_000, limit: 5 }),
  password: Object.freeze({ windowMs: 15 * 60_000, limit: 5 }),
  reportSubmission: Object.freeze({ windowMs: 60 * 60_000, limit: 5 }),
});

export default function createAuthModule({
  config,
  models = {},
  transactionRunner = withDatabaseTransaction,
}) {
  const settings = config ?? {};
  const UserModel = models.User ?? User;
  const AuthenticationSessionModel = models.AuthenticationSession ?? AuthenticationSession;
  const refreshTokenLifetime = settings.refreshTokenExpiresIn ?? '30d';
  const refreshLifetimeMs = parseDurationMilliseconds(refreshTokenLifetime);
  const rateLimits = {
    ...defaultRateLimits,
    ...settings.rateLimits,
  };

  if (!settings.passwordPolicy) {
    throw new TypeError('An agreed password policy must be provided to the auth module.');
  }
  if (
    !Number.isSafeInteger(settings.passwordPolicy.minLength) ||
    settings.passwordPolicy.minLength < 1 ||
    !Number.isSafeInteger(settings.passwordPolicy.maxLength) ||
    settings.passwordPolicy.maxLength < settings.passwordPolicy.minLength
  ) {
    throw new TypeError('The configured password policy is invalid.');
  }
  if (typeof settings.mobileRefreshTokenInResponse !== 'boolean') {
    throw new TypeError('The mobile refresh-token response transport must be agreed.');
  }
  if (typeof settings.dashboardOrigin !== 'string' || !settings.dashboardOrigin) {
    throw new TypeError('The trusted administrator dashboard origin must be configured.');
  }
  let dashboardOrigin;
  try {
    dashboardOrigin = new URL(settings.dashboardOrigin);
  } catch {
    throw new TypeError('The trusted administrator dashboard origin is invalid.');
  }
  if (
    !['http:', 'https:'].includes(dashboardOrigin.protocol) ||
    dashboardOrigin.origin !== settings.dashboardOrigin
  ) {
    throw new TypeError('The dashboard origin must be an exact HTTP or HTTPS origin.');
  }
  if (!settings.refreshCookieSameSite) {
    throw new TypeError('An explicit refresh-cookie SameSite policy must be configured.');
  }
  const normalizedSameSite = String(settings.refreshCookieSameSite).toLowerCase();
  if (!['strict', 'lax', 'none'].includes(normalizedSameSite)) {
    throw new TypeError('The refresh-cookie SameSite policy is invalid.');
  }
  if (
    settings.refreshCookieSecure != null &&
    typeof settings.refreshCookieSecure !== 'boolean'
  ) {
    throw new TypeError('The refresh-cookie Secure setting must be boolean.');
  }
  if (settings.refreshCookieSecure === false) {
    throw new TypeError('Dashboard refresh cookies must always be Secure.');
  }
  if (normalizedSameSite === 'none' && settings.refreshCookieSecure === false) {
    throw new TypeError('SameSite=None refresh cookies must be Secure.');
  }
  if (settings.passwordChangeSessionScope !== 'others') {
    throw new TypeError('Password-change session revocation scope must be configured as others.');
  }

  const refreshCookie = {
    name: 'tutorlink_refresh',
    path: '/api/v1/auth',
    secure: settings.refreshCookieSecure ?? true,
    sameSite: normalizedSameSite,
  };
  const userRepository = new MongoAuthUserRepository({ User: UserModel });
  async function getRequestContactDetails(userId) {
    const account = await UserModel.findById(userId)
      .select('+phoneNumber fullName status')
      .lean()
      .exec();
    if (!account) return null;
    return {
      fullName: account.fullName,
      accountStatus: account.status,
      ...(account.status === 'deactivated' || !account.phoneNumber
        ? {}
        : { phoneNumber: account.phoneNumber }),
    };
  }
  const sessionRepository = new MongoAuthenticationSessionRepository({
    AuthenticationSession: AuthenticationSessionModel,
  });
  const passwordHasher = new Argon2PasswordHasher(settings.argon2);
  const accessTokens = new JwtAccessTokenService({
    secret: settings.jwtAccessSecret,
    expiresIn: settings.jwtAccessExpiresIn ?? '15m',
  });
  const refreshTokens = {
    create: createRefreshToken,
    hash: hashRefreshToken,
  };
  const csrfTokens = new CsrfTokenService(settings.jwtAccessSecret);

  const registerUser = createRegisterUser({ userRepository, passwordHasher });
  const loginUser = createLoginUser({
    userRepository,
    sessionRepository,
    passwordHasher,
    accessTokens,
    refreshTokens,
    csrfTokens,
    refreshLifetimeMs,
  });
  const refreshAccessToken = createRefreshAccessToken({
    userRepository,
    sessionRepository,
    accessTokens,
    refreshTokens,
    csrfTokens,
  });
  const logoutUser = createLogoutUser({ sessionRepository, refreshTokens });
  const getCurrentUser = createGetCurrentUser({ userRepository });
  const revokePasswordChangeSessions = async ({
    userId,
    currentSessionId,
    credentialVersion,
    session,
  }) => {
    const updatedSessionCount = await sessionRepository.updateCredentialVersion(
      currentSessionId,
      userId,
      credentialVersion,
      { session },
    );
    if (updatedSessionCount !== 1) {
      throw new AuthError({
        code: 'PASSWORD_CHANGE_CONFLICT',
        message: 'The password change could not preserve this session. Sign in again and retry.',
      });
    }

    return sessionRepository.revokeOthersForUser(
      userId,
      currentSessionId,
      new Date(),
      { session },
    );
  };
  const changeOwnPassword = createChangeOwnPassword({
    userRepository,
    passwordHasher,
    revokeSessions: revokePasswordChangeSessions,
    withTransaction: transactionRunner,
  });
  const revokeUserSessions = createRevokeUserSessions({ sessionRepository });
  const administrativeAccounts = createManageAdministrativeAccounts({
    userRepository,
    revokeUserSessions,
  });
  const authenticate = createAuthenticate({
    accessTokens,
    userRepository,
    sessionRepository,
  });
  const controller = createAuthController({
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    getCurrentUser,
    changeOwnPassword,
    passwordPolicy: settings.passwordPolicy,
    mobileRefreshTokenInResponse: settings.mobileRefreshTokenInResponse,
    refreshLifetimeMs,
    refreshCookie,
  });
  const rateLimiters = {
    login: createRateLimiter(rateLimits.login),
    registration: createRateLimiter(rateLimits.registration),
    password: createRateLimiter(rateLimits.password),
    reportSubmission: createRateLimiter({
      ...rateLimits.reportSubmission,
      keyGenerator: (request) => `reporter:${request.auth.userId}`,
    }),
  };
  const requireDashboardCsrfMiddleware = requireDashboardCsrf({
    csrfTokens,
    dashboardOrigin: settings.dashboardOrigin,
    refreshCookieName: refreshCookie.name,
  });

  return {
    authRoutes: createAuthRoutes({
      controller,
      authenticate,
      rateLimiters,
      requireDashboardCsrf: requireDashboardCsrfMiddleware,
    }),
    userAccountRoutes: createUserAccountRoutes({
      controller,
      authenticate,
      passwordRateLimiter: rateLimiters.password,
    }),
    revokeUserSessions,
    getRequestContactDetails,
    administrativeAccounts,
    reportSubmissionRateLimiter: rateLimiters.reportSubmission,
    authenticate,
    authorizeRoles,
    requireResourceOwner,
    getAuthErrorHttpStatus,
    toAuthHttpError,
  };
}
