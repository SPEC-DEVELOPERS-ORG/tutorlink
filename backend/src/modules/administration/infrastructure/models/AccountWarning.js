import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const accountWarningSchema = new mongoose.Schema(
  {
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    correlationId: { type: String, required: true, trim: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

function rejectWarningMutation() {
  throw new Error('Account warning records are append-only.');
}

accountWarningSchema.pre('save', function rejectUpdatesToExistingWarnings() {
  if (!this.isNew) rejectWarningMutation();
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
  accountWarningSchema.pre(operation, rejectWarningMutation);
}

accountWarningSchema.pre(
  'deleteOne',
  { document: true, query: false },
  rejectWarningMutation,
);

accountWarningSchema.index(
  { targetUserId: 1, createdAt: -1 },
  { name: 'idx_account_warnings_target_created_at' },
);
accountWarningSchema.index(
  { actorUserId: 1, createdAt: -1 },
  { name: 'idx_account_warnings_actor_created_at' },
);

configureSerialization(accountWarningSchema);

const AccountWarning = mongoose.models.AccountWarning ??
  mongoose.model('AccountWarning', accountWarningSchema, 'accountWarnings');

export { accountWarningSchema as AccountWarningSchema };
export default AccountWarning;
