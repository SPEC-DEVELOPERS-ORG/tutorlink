import Notification from './infrastructure/models/Notification.js';
import createRequestNotificationService from './application/requestNotificationService.js';
import createNotificationQueryService from './application/notificationQueryService.js';
import createNotificationController from './presentation/notificationController.js';
import createNotificationRoutes from './presentation/notificationRoutes.js';

export default function createNotificationModule({ models = {} } = {}) {
  const notificationModel = models.Notification ?? Notification;
  const service = createRequestNotificationService({
    Notification: notificationModel,
  });
  const queryService = createNotificationQueryService({ Notification: notificationModel });
  const controller = createNotificationController({ service: queryService });
  return {
    requestNotifications: service,
    queryService,
    controller,
    createRoutes({ authenticate }) {
      if (typeof authenticate !== 'function') {
        throw new TypeError('An authentication middleware factory must be provided for notification routes.');
      }
      return createNotificationRoutes({ controller, authenticate });
    },
  };
}
