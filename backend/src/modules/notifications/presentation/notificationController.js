export default function createNotificationController({ service }) {
  return {
    list: async (request, response, next) => {
      try {
        const result = await service.listOwnNotifications(
          request.auth.userId,
          request.validatedNotificationListQuery,
        );
        return response.status(200).json({ success: true, data: result });
      } catch (error) {
        return next(error);
      }
    },
    markRead: async (request, response, next) => {
      try {
        const notification = await service.markOwnNotificationRead(
          request.params.id,
          request.auth.userId,
        );
        if (!notification) {
          return response.status(404).json({
            success: false,
            code: 'RESOURCE_NOT_FOUND',
            message: 'Notification not found.',
          });
        }
        return response.status(200).json({ success: true, data: notification });
      } catch (error) {
        return next(error);
      }
    },
    markAllRead: async (request, response, next) => {
      try {
        const result = await service.markAllOwnNotificationsRead(request.auth.userId);
        return response.status(200).json({ success: true, data: result });
      } catch (error) {
        return next(error);
      }
    },
  };
}
