import mongoose from 'mongoose';
import { documentTypes } from '../../domain/documentTypes.js';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const verificationDocumentSchema = new mongoose.Schema(
  {
    tutorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TutorProfile',
      required: true,
    },
    documentType: { type: String, required: true, trim: true, enum: documentTypes },
    // The value is cleared after file deletion; keep it out of ordinary reads and serialization.
    storageKey: { type: String, default: null, select: false },
    contentType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    storageState: {
      type: String,
      required: true,
      default: 'Uploading',
      enum: ['Uploading', 'Available', 'CleanupPending', 'Deleted'],
    },
    uploadedAt: Date,
    retentionSubmittedAt: Date,
    retentionDueAt: Date,
    retentionDeletionStartedAt: { type: Date, select: false },
    retentionHoldRevision: { type: Number, default: 0, select: false },
    deletedAt: Date,
    status: {
      type: String,
      required: true,
      default: 'Pending',
      enum: ['Pending', 'Verified', 'Rejected', 'ChangesRequested'],
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
  },
  { timestamps: true },
);

verificationDocumentSchema.index(
  { tutorId: 1, storageState: 1, createdAt: -1 },
  { name: 'idx_verification_documents_tutor_storage_state_created' },
);

verificationDocumentSchema.index(
  { tutorId: 1, status: 1 },
  { name: 'idx_verification_documents_tutor_status' },
);

configureSerialization(verificationDocumentSchema, {
  omitFields: ['storageKey'],
});

const VerificationDocument = mongoose.models.VerificationDocument ??
  mongoose.model(
    'VerificationDocument',
    verificationDocumentSchema,
    'verificationDocuments',
  );

export { verificationDocumentSchema as VerificationDocumentSchema };
export default VerificationDocument;
