import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const notificationEventTypes = [
  'NewTutoringRequest',
  'RequestAccepted',
  'RequestDeclined',
  'RequestWithdrawn',
  'ArrangementCancelled',
  'PendingRequestCancelledForTutorSuspension',
  'SuspensionReviewOutcome',
  'CompletionConfirmationRequested',
  'CompletionRejected',
  'CompletionConfirmed',
  'CompletionConfirmedAutomatically',
  'ReviewAvailable',
  'TutorProfileApproved',
  'TutorProfileRejected',
  'TutorProfileChangesRequested',
  'CredentialVerificationResult',
  'WarningIssued',
  'AccountSuspended',
  'ReportOutcome',
];

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventType: { type: String, required: true, enum: notificationEventTypes },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    relatedResourceType: {
      type: String,
      enum: ['tutoringRequest', 'tutorProfile', 'verificationDocument', 'review', 'user', 'report'],
    },
    relatedResourceId: mongoose.Schema.Types.ObjectId,
    completionAttemptId: String,
    deduplicationKey: { type: String, required: true, select: false },
    isRead: { type: Boolean, required: true, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index(
  { userId: 1, isRead: 1, createdAt: 1 },
  { name: 'idx_notifications_user_read_created_at' },
);
notificationSchema.index(
  { deduplicationKey: 1 },
  {
    unique: true,
    sparse: true,
    name: 'uniq_notifications_deduplication_key',
  },
);

configureSerialization(notificationSchema, {
  omitFields: ['deduplicationKey'],
});

const Notification = mongoose.models.Notification ??
  mongoose.model('Notification', notificationSchema, 'notifications');

export { notificationEventTypes, notificationSchema as NotificationSchema };
export default Notification;
