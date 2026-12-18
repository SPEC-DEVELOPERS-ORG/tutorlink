import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phoneNumber: { type: String, required: true, select: false },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      required: true,
      enum: ['parent', 'tutor', 'administrator'],
    },
    status: {
      type: String,
      required: true,
      enum: ['active', 'suspended', 'deactivated'],
    },
    suspensionReason: { type: String, trim: true },
    suspendedUntil: Date,
    termsVersion: String,
    termsAcceptedAt: Date,
    mustChangePassword: Boolean,
  },
  { timestamps: true, optimisticConcurrency: true },
);

userSchema.index(
  { phoneNumber: 1 },
  { unique: true, name: 'uniq_users_phone_number' },
);
userSchema.index({ role: 1, status: 1 }, { name: 'idx_users_role_status' });

function removePrivateUserFields(_document, value) {
  delete value.passwordHash;
  return value;
}

userSchema.set('toJSON', { transform: removePrivateUserFields });
userSchema.set('toObject', { transform: removePrivateUserFields });

const User =
  mongoose.models.User ?? mongoose.model('User', userSchema, 'users');

export { userSchema as UserSchema };
export default User;
