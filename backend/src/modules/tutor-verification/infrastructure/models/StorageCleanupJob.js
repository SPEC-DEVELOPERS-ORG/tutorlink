import mongoose from 'mongoose';

const storageCleanupJobSchema = new mongoose.Schema(
  {
    objectKey: { type: String, required: true },
    reason: {
      type: String,
      required: true,
      enum: ['UploadFailure', 'Retention', 'Replacement', 'Removal'],
    },
    status: {
      type: String,
      required: true,
      default: 'Pending',
      enum: ['Pending', 'Processing', 'Completed', 'NeedsReview'],
    },
    attemptCount: { type: Number, required: true, default: 0, min: 0 },
    nextAttemptAt: { type: Date, required: true, default: Date.now },
    lastAttemptAt: Date,
    claimToken: { type: String, default: null },
    claimExpiresAt: { type: Date, default: null },
    lastErrorCode: String,
  },
  { timestamps: true },
);

storageCleanupJobSchema.index(
  { objectKey: 1 },
  { unique: true, name: 'uniq_storage_cleanup_jobs_object_key' },
);
storageCleanupJobSchema.index(
  { status: 1, nextAttemptAt: 1 },
  { name: 'idx_storage_cleanup_jobs_due' },
);

const StorageCleanupJob = mongoose.models.StorageCleanupJob ??
  mongoose.model('StorageCleanupJob', storageCleanupJobSchema, 'storageCleanupJobs');

export { storageCleanupJobSchema as StorageCleanupJobSchema };
export default StorageCleanupJob;
