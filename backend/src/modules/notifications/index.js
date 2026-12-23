import Notification from './infrastructure/models/Notification.js';
import createRequestNotificationService from './application/requestNotificationService.js';

export default function createNotificationModule({ models = {} } = {}) {
  const service = createRequestNotificationService({
    Notification: models.Notification ?? Notification,
  });
  return { requestNotifications: service };
}
