import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const { Schema } = mongoose;
const revisionEventSchema = new Schema({
  eventType: { type: String, required: true, enum: ['CREATED', 'SUBMITTED', 'RESUBMITTED', 'CORRECTION_REQUESTED', 'APPROVED', 'REJECTED'] },
  actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  timestamp: { type: Date, required: true, default: Date.now },
  reason: { type: String, trim: true },
  snapshot: { type: Schema.Types.Mixed },
  submissionEventId: { type: Schema.Types.ObjectId },
  notificationEvent: { type: Schema.Types.Mixed, select: false },
  notificationDeliveredAt: { type: Date, select: false },
}, { timestamps: false });
revisionEventSchema.set('toJSON', {
  transform(_document, value) {
    delete value.notificationEvent;
    delete value.notificationDeliveredAt;
    return value;
  },
});

const profileRevisionSchema = new Schema({
  tutorId: { type: Schema.Types.ObjectId, ref: 'TutorProfile', required: true },
  revisionNumber: { type: Number, required: true, min: 1, validate: Number.isInteger },
  revisionType: { type: String, required: true, enum: ['InitialSubmission', 'MaterialUpdate'] },
  baseProfile: { type: Schema.Types.Mixed },
  proposedProfile: { type: Schema.Types.Mixed, required: true },
  documentChanges: { type: [Schema.Types.Mixed], default: [] },
  status: { type: String, required: true, enum: ['Draft', 'Submitted', 'CorrectionRequested', 'Approved', 'Rejected'] },
  submittedAt: Date,
  reviewedAt: Date,
  reviewerUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  decisionReason: { type: String, trim: true },
  revisionEvents: { type: [revisionEventSchema], default: [] },
}, { timestamps: true, optimisticConcurrency: true });

profileRevisionSchema.index({ tutorId: 1, revisionNumber: 1 }, { unique: true, name: 'uniq_profile_revision_number_per_tutor' });
profileRevisionSchema.index({ status: 1, revisionType: 1 }, { name: 'idx_profile_revision_review_queue' });
configureSerialization(profileRevisionSchema);

const ProfileRevision = mongoose.models.ProfileRevision ?? mongoose.model('ProfileRevision', profileRevisionSchema, 'profileRevisions');
export { profileRevisionSchema as ProfileRevisionSchema };
export default ProfileRevision;
