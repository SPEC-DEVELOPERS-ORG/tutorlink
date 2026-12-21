import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const { Schema } = mongoose;
const refreshTokenHashPattern = /^[a-f0-9]{64}$/i;

const authenticationSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
      match: [refreshTokenHashPattern, 'Refresh token hash is invalid.'],
    },
    credentialVersion: { type: Number, required: true, min: 0, default: 0 },
    clientType: {
      type: String,
      required: true,
      enum: ['mobile', 'dashboard'],
    },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true, optimisticConcurrency: true },
);

authenticationSessionSchema.index(
  { refreshTokenHash: 1 },
  { unique: true, name: 'uniq_auth_sessions_refresh_token_hash' },
);
authenticationSessionSchema.index(
  { userId: 1, revokedAt: 1, expiresAt: 1 },
  { name: 'idx_auth_sessions_user_status_expiry' },
);

configureSerialization(authenticationSessionSchema, {
  omitFields: ['refreshTokenHash', 'credentialVersion'],
});

const AuthenticationSession =
  mongoose.models.AuthenticationSession ??
  mongoose.model('AuthenticationSession', authenticationSessionSchema, 'auth_sessions');

export { authenticationSessionSchema as AuthenticationSessionSchema };
export default AuthenticationSession;
