import mongoose from 'mongoose';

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

const Review = mongoose.models.Review ??
  mongoose.model('Review', reviewSchema, 'reviews');

export { reviewSchema as ReviewSchema };
export default Review;
