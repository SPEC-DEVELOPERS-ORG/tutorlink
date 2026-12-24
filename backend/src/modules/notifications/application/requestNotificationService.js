export default function createRequestNotificationService({ Notification }) {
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

  return { create };
}
