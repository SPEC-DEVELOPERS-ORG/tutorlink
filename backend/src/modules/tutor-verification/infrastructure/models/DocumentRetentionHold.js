import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const documentRetentionHoldSchema = new mongoose.Schema(
  {
    tutorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TutorProfile',
      required: true,
    },
    kind: {
      type: String,
      required: true,
      enum: ['LawfulAuthority'],
    },
    authorityReference: { type: String, required: true, trim: true, select: false },
    reason: { type: String, required: true, trim: true, select: false },
    placedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    releasedAt: Date,
  },
  { timestamps: true },
);

documentRetentionHoldSchema.index(
  { tutorId: 1, releasedAt: 1 },
  { name: 'idx_document_retention_holds_tutor_active' },
);

configureSerialization(documentRetentionHoldSchema, {
  omitFields: ['authorityReference', 'reason'],
});

const DocumentRetentionHold = mongoose.models.DocumentRetentionHold ??
  mongoose.model('DocumentRetentionHold', documentRetentionHoldSchema, 'documentRetentionHolds');

export { documentRetentionHoldSchema as DocumentRetentionHoldSchema };
export default DocumentRetentionHold;
