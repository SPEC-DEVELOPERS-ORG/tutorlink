import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';
import {
  assignReportHandlingLevel,
  reportReasonCategories,
} from '../../domain/reportPolicy.js';
import reportStatuses from '../../domain/reportStatus.js';

const crossedRetentionDocumentSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  storageState: { type: String, required: true, enum: ['Available', 'CleanupPending', 'Deleted'] },
  cleanupJobStatus: {
    type: String,
    enum: ['Pending', 'Processing', 'Completed', 'NeedsReview', 'NotAvailable', 'Missing'],
  },
  cleanupOutcome: {
    type: String,
    required: true,
    enum: [
      'Deleted', 'Queued', 'InProgress', 'Unknown', 'RequiresReconciliation',
      'CleanupJobMissing', 'DeletionOutcomeUnknown', 'StorageDeletedMetadataPending',
      'MetadataInconsistent',
    ],
  },
}, { _id: false });

const documentPreservationFailureSchema = new mongoose.Schema({
  reason: { type: String, required: true, enum: ['RETENTION_DELETION_IN_PROGRESS'] },
  occurredAt: { type: Date, required: true },
  followUpRequired: { type: Boolean, required: true },
  fencedDocumentIds: [{ type: mongoose.Schema.Types.ObjectId, required: true }],
  crossedDeletionBoundaryDocuments: { type: [crossedRetentionDocumentSchema], required: true },
}, { _id: false });

const reportSchema = new mongoose.Schema(
  {
    reporterUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      select: false,
    },
    targetType: { type: String, required: true, enum: ['user', 'review'] },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reasonCategory: {
      type: String,
      required: true,
      enum: reportReasonCategories,
    },
    handlingLevel: { type: Number, required: true, enum: [1, 2, 3] },
    immediateChildSafetyRisk: { type: Boolean, required: true, default: false },
    explanation: String,
    status: {
      type: String,
      required: true,
      default: 'Open',
      enum: reportStatuses,
    },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolutionNote: String,
    isRetentionHoldActive: { type: Boolean, required: true, default: false },
    retentionHoldReleasedAt: Date,
    documentPreservationStatus: {
      type: String,
      required: true,
      default: 'NotRequired',
      enum: ['NotRequired', 'Protected', 'NoDocuments', 'PartialFailure'],
    },
    documentPreservationFailure: { type: documentPreservationFailureSchema, default: undefined },
  },
  { timestamps: true },
);

reportSchema.pre('validate', function assignInitialHandlingLevel() {
  if (
    this.isNew &&
    reportReasonCategories.includes(this.reasonCategory) &&
    typeof this.immediateChildSafetyRisk === 'boolean'
  ) {
    this.handlingLevel = assignReportHandlingLevel({
      reasonCategory: this.reasonCategory,
      immediateChildSafetyRisk: this.immediateChildSafetyRisk,
    });
  }
});

reportSchema.pre('validate', function synchronizeRetentionHold() {
  const isClosed = ['Resolved', 'Dismissed'].includes(this.status);

  if (isClosed) {
    if (this.isRetentionHoldActive && !this.retentionHoldReleasedAt) {
      this.retentionHoldReleasedAt = new Date();
    }
    this.isRetentionHoldActive = false;
    return;
  }

  if (this.handlingLevel >= 2) {
    this.isRetentionHoldActive = true;
    this.retentionHoldReleasedAt = undefined;
  }
});

reportSchema.index(
  { status: 1, handlingLevel: 1, createdAt: 1 },
  { name: 'idx_reports_status_level_created_at' },
);
reportSchema.index(
  { targetType: 1, targetId: 1, handlingLevel: 1, isRetentionHoldActive: 1 },
  { name: 'idx_reports_active_retention_target' },
);

configureSerialization(reportSchema, {
  omitFields: ['reporterUserId'],
});

const Report = mongoose.models.Report ??
  mongoose.model('Report', reportSchema, 'reports');

export { reportReasonCategories, reportSchema as ReportSchema, reportStatuses };
export default Report;
