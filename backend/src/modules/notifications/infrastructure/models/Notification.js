import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isRead: { type: Boolean, required: true, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index(
  { userId: 1, isRead: 1, createdAt: 1 },
  { name: 'idx_notifications_user_read_created_at' },
);

const Notification = mongoose.models.Notification ??
  mongoose.model('Notification', notificationSchema, 'notifications');

export { notificationSchema as NotificationSchema };
export default Notification;
