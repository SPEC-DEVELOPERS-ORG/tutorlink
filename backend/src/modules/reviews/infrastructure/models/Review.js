import mongoose from 'mongoose';
import { configureSerialization } from '../../../../shared/infrastructure/database/serialization.js';

const reviewSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TutoringRequest',
      required: true,
    },
    tutorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be an integer from 1 to 5.',
      },
    },
    comment: String,
    moderationStatus: {
      type: String,
      required: true,
      default: 'Visible',
      enum: ['Visible', 'Hidden'],
    },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    moderatedAt: Date,
    moderationReason: String,
  },
  { timestamps: true },
);

reviewSchema.index(
  { requestId: 1 },
  { unique: true, name: 'uniq_reviews_request_id' },
);
reviewSchema.index(
  { tutorId: 1, createdAt: 1 },
  { name: 'idx_reviews_tutor_created_at' },
);

configureSerialization(reviewSchema);

const Review = mongoose.models.Review ??
  mongoose.model('Review', reviewSchema, 'reviews');

export { reviewSchema as ReviewSchema };
export default Review;
