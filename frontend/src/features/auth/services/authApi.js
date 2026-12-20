import { apiRequest } from '../../../services/apiClient';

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
  logout() {
    return apiRequest('/auth/logout', { method: 'POST', skipUnauthorizedRedirect: true });
  },
  getMe() {
    return apiRequest('/auth/me', { method: 'GET', skipUnauthorizedRedirect: true });
  },
  changePassword(payload) {
    return apiRequest('/auth/change-password', { method: 'POST', body: payload });
  },
};
