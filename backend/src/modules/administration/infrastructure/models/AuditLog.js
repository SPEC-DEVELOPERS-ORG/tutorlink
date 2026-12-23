import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const auditLogSchema = new mongoose.Schema(
  {
    actorType: {
      type: String,
      required: true,
      default: 'User',
      enum: ['User', 'System'],
    },
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required() { return this.actorType === 'User'; },
    },
    tutorId: { type: mongoose.Schema.Types.ObjectId, ref: 'TutorProfile' },
    action: { type: String, required: true },
    reason: { type: String, trim: true, maxlength: 1000 },
    targetType: { type: String, required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    revisionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProfileRevision' },
    revisionEventId: { type: mongoose.Schema.Types.ObjectId },
    outcome: { type: String, required: true },
    correlationId: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

function rejectAuditMutation() {
  throw new Error('Audit log records are append-only.');
}

auditLogSchema.pre('save', function rejectUpdatesToExistingAuditRecords() {
  if (!this.isNew) rejectAuditMutation();
});

for (const operation of [
  'deleteMany',
  'deleteOne',
  'findOneAndDelete',
  'findOneAndReplace',
  'findOneAndUpdate',
  'replaceOne',
  'updateMany',
  'updateOne',
]) {
  auditLogSchema.pre(operation, rejectAuditMutation);
}

auditLogSchema.pre(
  'deleteOne',
  { document: true, query: false },
  rejectAuditMutation,
);

// These records are append-only; database credentials must also deny update/delete operations.
auditLogSchema.index(
  { targetType: 1, targetId: 1, createdAt: 1 },
  { name: 'idx_audit_logs_target_created_at' },
);
auditLogSchema.index(
  { actorUserId: 1, createdAt: 1 },
  { name: 'idx_audit_logs_actor_created_at' },
);
auditLogSchema.index(
  { revisionId: 1, createdAt: 1 },
  { name: 'idx_audit_logs_revision_created_at' },
);

configureSerialization(auditLogSchema);

const AuditLog = mongoose.models.AuditLog ??
  mongoose.model('AuditLog', auditLogSchema, 'auditLogs');

export { auditLogSchema as AuditLogSchema };
export default AuditLog;
