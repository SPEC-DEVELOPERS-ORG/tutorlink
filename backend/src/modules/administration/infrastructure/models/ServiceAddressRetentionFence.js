import mongoose from 'mongoose';

const serviceAddressRetentionFenceSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    revision: { type: Number, required: true, default: 0 },
  },
  { versionKey: false, timestamps: false },
);

const ServiceAddressRetentionFence = mongoose.models.ServiceAddressRetentionFence ??
  mongoose.model('ServiceAddressRetentionFence', serviceAddressRetentionFenceSchema, 'serviceAddressRetentionFences');

export { serviceAddressRetentionFenceSchema as ServiceAddressRetentionFenceSchema };
export default ServiceAddressRetentionFence;
