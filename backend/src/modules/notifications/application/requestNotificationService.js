export default function createRequestNotificationService({ Notification, logger = console }) {
  async function create(requestNotification, options = {}) {
    try {
      const [notification] = await Notification.create([requestNotification], options);
      return notification;
    } catch (error) {
      // A retry after a successful write is an idempotent success.
      if (error?.code === 11000) return null;
      throw error;
    }
  }

  async function createBestEffort(requestNotification) {
    try {
      return await create(requestNotification);
    } catch (error) {
      logger.error?.('In-app notification delivery failed.', {
        eventType: requestNotification?.eventType,
        code: error?.code,
      });
      return null;
    }
  }

  return { create, createBestEffort };
}
