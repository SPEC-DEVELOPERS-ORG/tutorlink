import { serializeCookie, readCookie } from '../http/cookies.js';
import resolveClientType from '../middleware/resolveClientType.js';
import {
  validateLoginRequest,
  validatePasswordChangeRequest,
  validateRegistrationRequest,
  validateRefreshRequest,
} from '../validators/authRequests.js';

function markNoStore(response) {
  response.set('Cache-Control', 'no-store');
}

function setRefreshCookie(response, cookieConfig, refreshToken, maxAge) {
  response.append('Set-Cookie', serializeCookie(
    cookieConfig.name,
    refreshToken,
    {
      httpOnly: true,
      secure: cookieConfig.secure,
      sameSite: cookieConfig.sameSite,
      path: cookieConfig.path,
      maxAge,
    },
  ));
}

function clearRefreshCookie(response, cookieConfig) {
  response.append('Set-Cookie', serializeCookie(
    cookieConfig.name,
    '',
    {
      httpOnly: true,
      secure: cookieConfig.secure,
      sameSite: cookieConfig.sameSite,
      path: cookieConfig.path,
      maxAge: 0,
    },
  ));
}

export default function createAuthController({
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
  getCurrentUser,
  changeOwnPassword,
  passwordPolicy,
  mobileRefreshTokenInResponse,
  refreshLifetimeMs,
  refreshCookie,
}) {
  return {
    async register(request, response) {
      const input = validateRegistrationRequest(request.body, passwordPolicy);
      const user = await registerUser(input);
      return response.status(201).json({
        success: true,
        message: 'Account created successfully.',
        data: user,
      });
    },

    async login(request, response) {
      const clientType = resolveClientType(request);
      const input = validateLoginRequest(request.body, passwordPolicy);
      const credentials = await loginUser({ ...input, clientType });

      markNoStore(response);
      const data = {
        accessToken: credentials.accessToken,
        refreshExpiresAt: credentials.refreshExpiresAt.toISOString(),
        user: credentials.user,
      };

      if (clientType === 'dashboard') {
        setRefreshCookie(
          response,
          refreshCookie,
          credentials.refreshToken,
          Math.floor(refreshLifetimeMs / 1_000),
        );
        data.csrfToken = credentials.csrfToken;
      } else if (mobileRefreshTokenInResponse) {
        data.refreshToken = credentials.refreshToken;
      }

      return response.status(200).json({
        success: true,
        message: 'Login successful.',
        data,
      });
    },

    async refresh(request, response) {
      const clientType = resolveClientType(request);
      const refreshToken = clientType === 'dashboard'
        ? readCookie(request, refreshCookie.name)
        : validateRefreshRequest(request.body).refreshToken;
      const credentials = await refreshAccessToken({ refreshToken, clientType });

      markNoStore(response);
      return response.status(200).json({
        success: true,
        message: 'Access token refreshed.',
        data: {
          accessToken: credentials.accessToken,
          refreshExpiresAt: credentials.refreshExpiresAt.toISOString(),
          user: credentials.user,
          ...(clientType === 'dashboard' ? { csrfToken: credentials.csrfToken } : {}),
        },
      });
    },

    async logout(request, response) {
      const clientType = resolveClientType(request);
      const refreshToken = clientType === 'dashboard'
        ? readCookie(request, refreshCookie.name)
        : request.body?.refreshToken;

      await logoutUser({ refreshToken });
      if (clientType === 'dashboard') clearRefreshCookie(response, refreshCookie);
      markNoStore(response);
      return response.status(204).end();
    },

    async currentUser(request, response) {
      const user = await getCurrentUser(request.auth.userId);
      response.set('Cache-Control', 'no-store');
      return response.status(200).json({ success: true, data: user });
    },

    async changePassword(request, response) {
      const input = validatePasswordChangeRequest(request.body, passwordPolicy);
      const result = await changeOwnPassword({
        ...input,
        userId: request.auth.userId,
        currentSessionId: request.auth.sessionId,
      });

      markNoStore(response);
      return response.status(200).json({
        success: true,
        message: 'Password changed successfully.',
        data: result,
      });
    },
  };
}
