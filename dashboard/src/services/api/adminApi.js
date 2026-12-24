import { apiRequest, dashboardSession } from './client';

export async function loginAdministrator(phoneNumber, password) {
  const response = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phoneNumber, password }),
  });
  const data = response?.data ?? {};

  dashboardSession.setAccessToken(data.accessToken);
  dashboardSession.setCsrfToken(data.csrfToken);

  return data;
}

export async function getCurrentAdministrator() {
  const response = await apiRequest('/auth/me');
  return response?.data ?? null;
}

export async function refreshAdministratorSession(sessionOwner = {
  accessToken: dashboardSession.getAccessToken(),
  csrfToken: dashboardSession.getCsrfToken(),
}) {
  if (
    dashboardSession.getAccessToken() !== sessionOwner.accessToken ||
    dashboardSession.getCsrfToken() !== sessionOwner.csrfToken
  ) {
    const error = new Error('The administrator session changed before renewal started.');
    error.code = 'SESSION_CHANGED';
    throw error;
  }
  const response = await apiRequest('/auth/refresh', {
    method: 'POST',
    sessionOwner,
  });
  const data = response?.data ?? {};
  if (!data.accessToken || !data.csrfToken) {
    const error = new Error('The server did not return renewed session credentials.');
    error.code = 'SESSION_REFRESH_FAILED';
    throw error;
  }
  if (
    dashboardSession.getAccessToken() !== sessionOwner.accessToken ||
    dashboardSession.getCsrfToken() !== sessionOwner.csrfToken
  ) {
    const error = new Error('The administrator session changed while it was being renewed.');
    error.code = 'SESSION_CHANGED';
    throw error;
  }
  dashboardSession.setAccessToken(data.accessToken);
  dashboardSession.setCsrfToken(data.csrfToken);
  return data;
}

export async function logoutAdministrator() {
  await apiRequest('/auth/logout', { method: 'POST', body: '{}' });
  dashboardSession.clear();
}

export async function changeAdministratorPassword(currentPassword, newPassword) {
  const response = await apiRequest('/users/me/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return response?.data ?? null;
}

export async function getAdministratorStatistics() {
  const response = await apiRequest('/admin/statistics');
  return response?.data ?? null;
}
