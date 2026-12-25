import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';
import {
  MAX_NOTIFICATION_EVENTS,
  MAX_STATUS_HISTORY_ENTRIES,
} from '../../domain/requestLimits.js';

const requestStatuses = [
  'Pending',
  'Accepted',
  'Completion Pending',
  'Declined',
  'Withdrawn',
  'Cancelled',
  'Completed',
];
const requestNotificationEventTypes = [
  'NewTutoringRequest',
  'RequestAccepted',
  'RequestDeclined',
  'RequestWithdrawn',
  'ArrangementCancelled',
  'CompletionConfirmationRequested',
  'CompletionRejected',
  'CompletionConfirmed',
  'CompletionConfirmedAutomatically',
  'ReviewAvailable',
];

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: requestStatuses },
    toStatus: { type: String, required: true, enum: requestStatuses },
    actorType: {
      type: String,
      required: true,
      enum: ['parent', 'tutor', 'SYSTEM', 'ADMIN'],
    },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const notificationEventSchema = new mongoose.Schema(
  {
    eventType: { type: String, required: true, enum: requestNotificationEventTypes },
    recipientUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deduplicationKey: { type: String, required: true },
    completionAttemptId: String,
    createdAt: { type: Date, required: true, default: Date.now },
    deliveredAt: Date,
  },
  { _id: false },
);

statusHistoryEntrySchema.pre('validate', function validateHistoryActor() {
  if (this.actorType === 'SYSTEM' && this.actorUserId) {
    this.invalidate('actorUserId', 'System transitions cannot have a user actor.');
  }
  if (this.actorType !== 'SYSTEM' && !this.actorUserId) {
    this.invalidate('actorUserId', 'User transitions require an actor user ID.');
  }
});

const tutoringRequestSchema = new mongoose.Schema(
  {
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    tutorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    learnerGradeLevel: { type: String, required: true, trim: true },
    subjects: {
      type: [String],
      required: true,
      validate: {
        validator: (value) => value.length > 0,
        message: 'At least one subject is required.',
      },
    },
    academicNeeds: { type: String, required: true, trim: true },
    neighborhood: { type: String, required: true, trim: true },
    preferredSchedule: { type: String, required: true, trim: true },
    languagePreference: String,
    tutorGenderPreference: String,
    additionalRequirements: String,
    status: {
      type: String,
      required: true,
      default: 'Pending',
      enum: requestStatuses,
    },
    // Exact address is private and only selected by an authorized detail operation.
    serviceAddress: { type: String, select: false },
    cancelledBy: {
      type: String,
      enum: ['parent', 'tutor', 'SYSTEM', 'ADMIN'],
    },
    cancelledAt: Date,
    cancellationReason: String,
    completionPendingAt: Date,
    completionPendingBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    completionAttemptId: String,
    notificationRetryAt: Date,
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
      validate: {
        validator: (entries) => entries.length <= MAX_STATUS_HISTORY_ENTRIES,
        message: `Status history is limited to ${MAX_STATUS_HISTORY_ENTRIES} entries.`,
      },
    },
    notificationEvents: {
      type: [notificationEventSchema],
      default: [],
      validate: {
        validator: (events) => events.length <= MAX_NOTIFICATION_EVENTS,
        message: `Notification event history is limited to ${MAX_NOTIFICATION_EVENTS} entries.`,
      },
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);

tutoringRequestSchema.index(
  { parentId: 1, createdAt: 1 },
  { name: 'idx_tutoring_requests_parent_created_at' },
);
tutoringRequestSchema.index(
  { tutorId: 1, status: 1, createdAt: 1 },
  { name: 'idx_tutoring_requests_tutor_status_created_at' },
);
tutoringRequestSchema.index(
  { status: 1, completionPendingAt: 1 },
  { name: 'idx_tutoring_requests_status_completion_pending_at' },
);
tutoringRequestSchema.index(
  { parentId: 1, tutorId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Pending' },
    name: 'uniq_pending_request_per_parent_tutor',
  },
);

configureSerialization(tutoringRequestSchema, {
  omitFields: ['serviceAddress'],
});

const TutoringRequest = mongoose.models.TutoringRequest ??
  mongoose.model('TutoringRequest', tutoringRequestSchema, 'tutoringRequests');

export {
  MAX_STATUS_HISTORY_ENTRIES,
  requestStatuses,
  requestNotificationEventTypes,
  tutoringRequestSchema as TutoringRequestSchema,
};
export default TutoringRequest;
