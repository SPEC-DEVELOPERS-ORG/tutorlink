import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    targetType: { type: String, required: true, enum: ['user', 'review'] },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reasonCategory: { type: String, required: true, trim: true },
    handlingLevel: { type: Number, enum: [1, 2, 3] },
    explanation: String,
    // Exact report status values are not defined in the source documentation.
    status: String,
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolutionNote: String,
  },
  { timestamps: true },
);

reportSchema.index(
  { status: 1, handlingLevel: 1, createdAt: 1 },
  { name: 'idx_reports_status_level_created_at' },
);

const Report = mongoose.models.Report ??
  mongoose.model('Report', reportSchema, 'reports');

export { reportSchema as ReportSchema };
export default Report;
