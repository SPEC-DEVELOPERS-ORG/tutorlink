export default class MongoTutorProfileRepository {
  constructor({ TutorProfile, ProfileRevision }) { this.TutorProfile = TutorProfile; this.ProfileRevision = ProfileRevision; }
  findByUserId(userId, { session } = {}) { return this.TutorProfile.findOne({ userId }).session(session ?? null); }
  findById(id, { session } = {}) { return this.TutorProfile.findById(id).session(session ?? null); }
  create(values, { session } = {}) { return this.TutorProfile.create([values], { session }).then(([profile]) => profile); }
  save(profile, { session } = {}) { return profile.save({ session }); }
  findCurrentRevision(profile, { session } = {}) {
    if (!profile.currentRevisionId) return null;
    return this.ProfileRevision.findOne({ _id: profile.currentRevisionId, tutorId: profile._id }).session(session ?? null);
  }
  async nextRevisionNumber(tutorId, { session } = {}) {
    const latest = await this.ProfileRevision.findOne({ tutorId }).sort({ revisionNumber: -1 }).session(session ?? null);
    return (latest?.revisionNumber ?? 0) + 1;
  }
  createRevision(values, { session } = {}) { return this.ProfileRevision.create([values], { session }).then(([revision]) => revision); }
  saveRevision(revision, { session } = {}) { return revision.save({ session }); }
  findDecisionForSubmission(tutorId, submissionEventId, eventType, { session } = {}) {
    return this.ProfileRevision.findOne({
      tutorId,
      revisionEvents: { $elemMatch: { submissionEventId, eventType } },
    }).select('+revisionEvents.notificationEvent +revisionEvents.notificationDeliveredAt').session(session ?? null);
  }
  async markRevisionNotificationDelivered(revisionId, decisionEventId, deliveredAt) {
    return this.ProfileRevision.updateOne({
      _id: revisionId,
      revisionEvents: { $elemMatch: { _id: decisionEventId, notificationDeliveredAt: { $exists: false } } },
    }, { $set: { 'revisionEvents.$.notificationDeliveredAt': deliveredAt } });
  }
  findPending({ session } = {}) {
    return this.ProfileRevision.find({ status: 'Submitted' }).populate({
      path: 'tutorId',
      select: 'approvalStatus currentRevisionId credentialRevisionId userId publishedProfile category education institution picture subjects gradeLevels languages serviceAreas rates experienceYears gender description availability ratingAvg ratingCount credentialStatus',
      match: { approvalStatus: { $in: ['Submitted', 'Approved'] } },
    }).sort({ submittedAt: 1 }).session(session ?? null);
  }
}
