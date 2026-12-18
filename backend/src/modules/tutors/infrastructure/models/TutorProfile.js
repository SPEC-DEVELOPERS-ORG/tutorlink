import mongoose from 'mongoose';

const { Schema } = mongoose;

function isOptionalObject(value) {
  return (
    value == null ||
    (typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date))
  );
}

const ratesSchema = new Schema(
  {
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: 'Rate amount must be a positive number.',
      },
    },
    pricingUnit: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const tutorProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    picture: String,
    category: String,
    education: String,
    institution: String,
    experienceYears: { type: Number, min: 0 },
    gender: String,
    description: String,
    subjects: { type: [String], default: undefined },
    gradeLevels: { type: [String], default: undefined },
    languages: { type: [String], default: undefined },
    serviceAreas: { type: [String], default: undefined },
    // The source specifies bounded embedded availability but leaves its shape and bound open.
    availability: {
      type: Schema.Types.Mixed,
      validate: {
        validator: isOptionalObject,
        message: 'Availability must be an object.',
      },
    },
    // Currency representation is unspecified; the documented amount and pricing unit are modeled.
    rates: ratesSchema,
    approvalStatus: {
      type: String,
      required: true,
      enum: [
        'Draft',
        'Submitted',
        'Approved',
        'Rejected',
        'ChangesRequested',
        'Suspended',
      ],
    },
    credentialStatus: {
      type: String,
      required: true,
      enum: ['None', 'Pending', 'Verified', 'Rejected', 'ChangesRequested'],
    },
    ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    // Snapshot and revision object shapes are not defined in the source schema.
    publishedProfile: {
      type: Schema.Types.Mixed,
      validate: {
        validator: isOptionalObject,
        message: 'Published profile must be an object.',
      },
    },
    pendingRevision: {
      type: Schema.Types.Mixed,
      validate: {
        validator: isOptionalObject,
        message: 'Pending revision must be an object.',
      },
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);

tutorProfileSchema.index(
  { userId: 1 },
  { unique: true, name: 'uniq_tutor_profiles_user_id' },
);
tutorProfileSchema.index(
  { approvalStatus: 1 },
  { name: 'idx_tutor_profiles_approval_status' },
);
tutorProfileSchema.index({ subjects: 1 }, { name: 'idx_tutor_profiles_subjects' });
tutorProfileSchema.index(
  { gradeLevels: 1 },
  { name: 'idx_tutor_profiles_grade_levels' },
);
tutorProfileSchema.index(
  { serviceAreas: 1 },
  { name: 'idx_tutor_profiles_service_areas' },
);
tutorProfileSchema.index(
  { credentialStatus: 1 },
  { name: 'idx_tutor_profiles_credential_status' },
);

const TutorProfile = mongoose.models.TutorProfile ??
  mongoose.model('TutorProfile', tutorProfileSchema, 'tutorProfiles');

export { tutorProfileSchema as TutorProfileSchema };
export default TutorProfile;
