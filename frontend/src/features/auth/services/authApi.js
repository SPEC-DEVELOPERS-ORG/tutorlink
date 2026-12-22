import { apiRequest } from '../../../services/apiClient';
import { authStorage } from '../../../services/authStorage';

export const authApi = {
  login(payload) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipUnauthorizedRedirect: true,
    });
  },
  register(payload) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipUnauthorizedRedirect: true,
    });
  },
  logout(refreshToken) {
    return apiRequest('/auth/logout', {
      method: 'POST', body: { refreshToken }, skipUnauthorizedRedirect: true,
    });
  },
  refresh(refreshToken) {
    return apiRequest('/auth/refresh', {
      method: 'POST', body: { refreshToken }, skipAuth: true, skipUnauthorizedRedirect: true,
    });
  },
  getMe() {
    return apiRequest('/auth/me', { method: 'GET', skipUnauthorizedRedirect: true });
  },
  changePassword(payload) {
    return apiRequest('/users/me/password', { method: 'PATCH', body: payload });
  },
};
