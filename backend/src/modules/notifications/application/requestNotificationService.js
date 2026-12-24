export default function createRequestNotificationService({ Notification }) {
  async function create(requestNotification) {
    try {
      return await Notification.create(requestNotification);
    } catch (error) {
      // A retry after a successful write is an idempotent success.
      if (error?.code === 11000) return null;
      throw error;
    }
  }

  return { create };
}
