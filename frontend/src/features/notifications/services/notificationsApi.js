import { apiRequest } from '../../../services/apiClient';

/**
 * ASSUMPTION: Notification endpoints (A7) are not yet merged to staging.
 * Fields match backend/src/modules/notifications/infrastructure/models/Notification.js:
 * { id, eventType, message, relatedResourceType, relatedResourceId, isRead, createdAt }.
 */
export async function listNotifications(params = {}) {
  return apiRequest('/notifications', {
    method: 'GET',
    query: params,
  });
}

export async function markNotificationRead(notificationId) {
  return apiRequest(`/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
  });
}

export async function markAllNotificationsRead() {
  return apiRequest('/notifications/read-all', {
    method: 'PATCH',
  });
}
