import mongoose from 'mongoose';

const notificationProjection = [
  '_id',
  'eventType',
  'message',
  'relatedResourceType',
  'relatedResourceId',
  'completionAttemptId',
  'isRead',
  'createdAt',
].join(' ');

function toNotificationDto(notification) {
  if (!notification) return null;

  const dto = {
    id: String(notification._id ?? notification.id),
    eventType: notification.eventType,
    message: notification.message,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  };
  if (notification.relatedResourceType != null) {
    dto.relatedResourceType = notification.relatedResourceType;
  }
  if (notification.relatedResourceId != null) {
    dto.relatedResourceId = String(notification.relatedResourceId);
  }
  if (notification.completionAttemptId != null) {
    dto.completionAttemptId = notification.completionAttemptId;
  }
  return dto;
}

export default function createNotificationQueryService({ Notification }) {
  async function listOwnNotifications(userId, { page = 1, limit = 20 } = {}) {
    const filter = { userId };
    const [notifications, totalItems, unreadCount] = await Promise.all([
      Notification.find(filter)
        .select(notificationProjection)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      Notification.countDocuments(filter).exec(),
      Notification.countDocuments({ ...filter, isRead: false }).exec(),
    ]);

    return {
      data: notifications.map(toNotificationDto),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
      unreadCount,
    };
  }

  async function markOwnNotificationRead(notificationId, userId) {
    if (!mongoose.isValidObjectId(notificationId)) return null;

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId },
      { $set: { isRead: true } },
      { new: true },
    )
      .select(notificationProjection)
      .lean()
      .exec();

    return toNotificationDto(notification);
  }

  async function markAllOwnNotificationsRead(userId) {
    const result = await Notification.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true } },
    ).exec();

    return { updatedCount: result.modifiedCount };
  }

  return {
    listOwnNotifications,
    markOwnNotificationRead,
    markAllOwnNotificationsRead,
  };
}
