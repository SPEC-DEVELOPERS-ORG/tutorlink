import mongoose from 'mongoose';

const verificationDocumentSchema = new mongoose.Schema(
  {
    tutorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TutorProfile',
      required: true,
    },
    documentType: { type: String, required: true, trim: true },
    // The value is cleared after file deletion; keep it out of ordinary reads and serialization.
    storageKey: { type: String, default: null, select: false },
    // Exact review status values are not defined in the source documentation.
    status: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: Date,
  },
  { timestamps: true },
);

verificationDocumentSchema.index(
  { tutorId: 1, status: 1 },
  { name: 'idx_verification_documents_tutor_status' },
);

function removePrivateStorageKey(_document, value) {
  delete value.storageKey;
  return value;
}

verificationDocumentSchema.set('toJSON', {
  transform: removePrivateStorageKey,
});
verificationDocumentSchema.set('toObject', {
  transform: removePrivateStorageKey,
});

const VerificationDocument = mongoose.models.VerificationDocument ??
  mongoose.model(
    'VerificationDocument',
    verificationDocumentSchema,
    'verificationDocuments',
  );

export { verificationDocumentSchema as VerificationDocumentSchema };
export default VerificationDocument;
