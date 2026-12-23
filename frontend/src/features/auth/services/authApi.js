import { apiRequest } from '../../../services/apiClient';

export const authApi = {
  refresh(refreshToken) {
    return apiRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
      skipAuth: true,
      skipUnauthorizedRedirect: true,
      headers: { 'x-client-type': 'mobile' },
    });
  },
  login(payload) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipUnauthorizedRedirect: true,
      headers: { 'x-client-type': 'mobile' },
    });
  },
  register(payload) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
      skipUnauthorizedRedirect: true,
      headers: { 'x-client-type': 'mobile' },
    });
  },
  logout(refreshToken) {
    return apiRequest('/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : undefined,
      skipAuth: true,
      skipUnauthorizedRedirect: true,
      headers: { 'x-client-type': 'mobile' },
    });
  },
  getMe() {
    return apiRequest('/auth/me', { method: 'GET', skipUnauthorizedRedirect: true });
  },
  changePassword(payload) {
    return apiRequest('/users/me/password', { method: 'PATCH', body: payload });
  },
};
