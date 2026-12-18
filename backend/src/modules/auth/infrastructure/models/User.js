import mongoose from 'mongoose';

const canonicalPhoneNumberPattern = /^\+251[79]\d{8}$/;

function normalizePhoneNumber(value) {
  if (typeof value !== 'string') return value;

  const compactValue = value.trim().replace(/[\s()-]/g, '');

  if (/^0[79]\d{8}$/.test(compactValue)) {
    return `+251${compactValue.slice(1)}`;
  }

  if (/^251[79]\d{8}$/.test(compactValue)) {
    return `+${compactValue}`;
  }

  return compactValue;
}

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phoneNumber: {
      type: String,
      required: true,
      select: false,
      set: normalizePhoneNumber,
      match: [
        canonicalPhoneNumberPattern,
        'Phone number must use +2517XXXXXXXX or +2519XXXXXXXX format.',
      ],
    },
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

export { normalizePhoneNumber, userSchema as UserSchema };
export default User;
