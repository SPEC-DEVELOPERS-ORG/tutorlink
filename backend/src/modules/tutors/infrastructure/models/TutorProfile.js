import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const { Schema } = mongoose;

const daysOfWeek = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const MAX_AVAILABILITY_WINDOWS = 28;
const MAX_WINDOWS_PER_DAY = 4;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const tutorCategories = [
  'CurrentUniversityStudent',
  'UniversityGraduate',
  'QualifiedTeacher',
];

function isOptionalObject(value) {
  return (
    value == null ||
    (typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date))
  );
}

const availabilityWindowSchema = new Schema(
  {
    dayOfWeek: { type: String, required: true, enum: daysOfWeek },
    startTime: { type: String, required: true, match: timePattern },
    endTime: { type: String, required: true, match: timePattern },
  },
  { _id: false },
);

availabilityWindowSchema.pre('validate', function validateTimeWindow() {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate('endTime', 'End time must be later than start time.');
  }
});

function validateAvailabilityWindows(windows) {
  if (!Array.isArray(windows) || windows.length > MAX_AVAILABILITY_WINDOWS) {
    return false;
  }

  const countsByDay = new Map();
  for (const window of windows) {
    const count = (countsByDay.get(window.dayOfWeek) ?? 0) + 1;
    if (count > MAX_WINDOWS_PER_DAY) return false;
    countsByDay.set(window.dayOfWeek, count);
  }

  return windows.every((window, index) =>
    windows.slice(index + 1).every((other) => {
      if (window.dayOfWeek !== other.dayOfWeek) return true;
      return window.endTime <= other.startTime || other.endTime <= window.startTime;
    }),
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
    currency: { type: String, required: true, default: 'ETB', enum: ['ETB'] },
  },
  { _id: false },
);

const tutorProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    picture: String,
    fullName: { type: String, trim: true },
    category: { type: String, enum: tutorCategories },
    education: String,
    institution: String,
    experienceYears: { type: Number, min: 0 },
    gender: String,
    description: String,
    subjects: { type: [String], default: undefined },
    gradeLevels: { type: [String], default: undefined },
    languages: { type: [String], default: undefined },
    serviceAreas: { type: [String], default: undefined },
    // Weekly local-time windows are bounded to four per day and 28 in total.
    availability: {
      type: [availabilityWindowSchema],
      default: undefined,
      validate: {
        validator: validateAvailabilityWindows,
        message:
          'Availability must contain at most four non-overlapping windows per day.',
      },
    },
    rates: ratesSchema,
    approvalStatus: {
      type: String,
      required: true,
      default: 'Draft',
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
      default: 'None',
      enum: ['None', 'Pending', 'Verified', 'Rejected', 'ChangesRequested'],
    },
    ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: {
      type: Number,
      min: 0,
      default: 0,
      validate: { validator: Number.isInteger, message: 'Rating count must be an integer.' },
    },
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

configureSerialization(tutorProfileSchema);

const TutorProfile = mongoose.models.TutorProfile ??
  mongoose.model('TutorProfile', tutorProfileSchema, 'tutorProfiles');

export { tutorProfileSchema as TutorProfileSchema };
export { daysOfWeek, MAX_AVAILABILITY_WINDOWS, tutorCategories };
export default TutorProfile;
