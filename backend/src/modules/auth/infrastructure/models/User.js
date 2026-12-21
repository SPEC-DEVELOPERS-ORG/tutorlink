import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';
import {
  canonicalPhoneNumberPattern,
  normalizePhoneNumber,
} from '../../domain/phoneNumber.js';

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
    credentialVersion: { type: Number, required: true, min: 0, default: 0 },
    role: {
      type: String,
      required: true,
      enum: ['parent', 'tutor', 'administrator'],
    },
    status: {
      type: String,
      required: true,
      default: 'active',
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

configureSerialization(userSchema, {
  omitFields: ['passwordHash', 'phoneNumber', 'credentialVersion'],
});

const User =
  mongoose.models.User ?? mongoose.model('User', userSchema, 'users');

export { normalizePhoneNumber, userSchema as UserSchema };
export default User;
