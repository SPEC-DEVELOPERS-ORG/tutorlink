import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const parentProfileSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  learnerGrade: String,
  subjects: { type: [String], default: undefined },
  neighborhood: String,
});

parentProfileSchema.index(
  { userId: 1 },
  { unique: true, name: 'uniq_parent_profiles_user_id' },
);

configureSerialization(parentProfileSchema);

const ParentProfile = mongoose.models.ParentProfile ??
  mongoose.model('ParentProfile', parentProfileSchema, 'parentProfiles');

export { parentProfileSchema as ParentProfileSchema };
export default ParentProfile;
