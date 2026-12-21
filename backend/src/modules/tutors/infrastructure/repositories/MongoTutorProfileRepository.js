export default class MongoTutorProfileRepository {
  constructor({ TutorProfile }) { this.TutorProfile = TutorProfile; }
  findByUserId(userId) { return this.TutorProfile.findOne({ userId }); }
  findById(id) { return this.TutorProfile.findById(id); }
  create(values) { return this.TutorProfile.create(values); }
  findPending() { return this.TutorProfile.find({ $or: [{ approvalStatus: 'Submitted' }, { 'pendingRevision.submittedAt': { $type: 'date' } }] }).sort({ updatedAt: 1 }); }
}
