import { randomUUID } from 'node:crypto';
import { credentialFields, editableFields, fail, materialFields, profileSnapshot, validateForSubmission, validateProfileInput } from './profileRules.js';

export default function createTutorProfileService({ profiles, users, auditLog, hasDocuments = async () => false }) {
  async function own(userId) {
    const profile = await profiles.findByUserId(userId);
    if (!profile) fail('RESOURCE_NOT_FOUND', 'Tutor profile was not found.', 404);
    return profile;
  }
  function adminDecision(profile, action) {
    if (profile.approvalStatus !== 'Submitted') fail('INVALID_PROFILE_STATE', 'The profile is not awaiting an initial review.', 409);
    if (action === 'approve') {
      profile.approvalStatus = 'Approved';
      profile.publishedProfile = profileSnapshot(profile);
    } else if (action === 'reject') profile.approvalStatus = 'Rejected';
    else profile.approvalStatus = 'ChangesRequested';
  }
  async function record(actorUserId, action, profile) {
    if (auditLog) await auditLog.create({ actorUserId, action, targetType: 'TutorProfile', targetId: profile._id, outcome: 'Success', correlationId: randomUUID() });
  }
  return {
    async create(userId, input) {
      validateProfileInput(input);
      const user = await users.findById(userId);
      if (!user || user.role !== 'tutor') fail('FORBIDDEN', 'Only tutor accounts can create tutor profiles.', 403);
      if (await profiles.findByUserId(userId)) fail('TUTOR_PROFILE_EXISTS', 'A tutor profile already exists for this account.', 409);
      return profiles.create({ ...input, userId, approvalStatus: 'Draft', credentialStatus: 'None' });
    },
    async getMine(userId) { return own(userId); },
    async update(userId, input) {
      validateProfileInput(input, { partial: true });
      if (Object.keys(input).length === 0) fail('VALIDATION_FAILED', 'At least one profile field is required.');
      const profile = await own(userId);
      if (['Submitted', 'Suspended'].includes(profile.approvalStatus)) fail('INVALID_PROFILE_STATE', 'This profile cannot be edited in its current state.', 409);
      const changed = Object.keys(input).filter((key) => JSON.stringify(profile[key]) !== JSON.stringify(input[key]));
      const material = changed.some((key) => materialFields.includes(key));
      if (material && profile.approvalStatus === 'Approved') {
        if (profile.pendingRevision) fail('REVISION_ALREADY_PENDING', 'A material profile revision is already awaiting review.', 409);
        profile.pendingRevision = { ...profileSnapshot(profile), ...input, submittedAt: null };
        if (changed.some((key) => credentialFields.has(key))) profile.credentialStatus = 'Pending';
      }
      for (const key of changed.filter((name) => !material || profile.approvalStatus !== 'Approved' || !['category', 'education', 'institution', 'picture', 'fullName'].includes(name))) {
        profile[key] = input[key];
        if (profile.approvalStatus === 'Approved') profile.publishedProfile = { ...profile.publishedProfile, [key]: input[key] };
      }
      if (material && profile.approvalStatus !== 'Approved') {
        for (const key of changed.filter((name) => ['category', 'education', 'institution', 'picture', 'fullName'].includes(name))) profile[key] = input[key];
        if (changed.some((key) => credentialFields.has(key))) profile.credentialStatus = 'Pending';
      }
      await profile.save();
      return profile;
    },
    async submit(userId) {
      const profile = await own(userId);
      if (!['Draft', 'Rejected', 'ChangesRequested'].includes(profile.approvalStatus) && !profile.pendingRevision) fail('INVALID_PROFILE_STATE', 'The profile cannot be submitted from its current state.', 409);
      validateForSubmission(profile, await hasDocuments(profile._id));
      if (profile.pendingRevision) {
        profile.pendingRevision.submittedAt = new Date();
        profile.markModified?.('pendingRevision');
      }
      else profile.approvalStatus = 'Submitted';
      await profile.save();
      return profile;
    },
    async reviewStatus(userId) {
      const profile = await profiles.findByUserId(userId);
      return profile ? { approvalStatus: profile.approvalStatus, credentialStatus: profile.credentialStatus } : { approvalStatus: 'Draft', credentialStatus: 'None' };
    },
    async pending() { return profiles.findPending(); },
    async decide(actorUserId, id, action) {
      if (!['approve', 'reject', 'requestChanges'].includes(action)) fail('VALIDATION_FAILED', 'Decision must be approve, reject, or requestChanges.');
      const profile = await profiles.findById(id);
      if (!profile) fail('RESOURCE_NOT_FOUND', 'Tutor profile was not found.', 404);
      adminDecision(profile, action);
      await profile.save();
      await record(actorUserId, `TutorProfile.${action}`, profile);
      return profile;
    },
    async decideRevision(actorUserId, id, action) {
      if (!['approve', 'reject', 'requestChanges'].includes(action)) fail('VALIDATION_FAILED', 'Decision must be approve, reject, or requestChanges.');
      const profile = await profiles.findById(id);
      if (!profile) fail('RESOURCE_NOT_FOUND', 'Tutor profile was not found.', 404);
      if (!profile.pendingRevision || !profile.pendingRevision.submittedAt) fail('INVALID_PROFILE_STATE', 'No submitted revision is awaiting review.', 409);
      if (action === 'approve') {
        const revision = profile.pendingRevision.toObject?.() ?? profile.pendingRevision;
        for (const field of editableFields) if (field !== 'supportingDocuments' && revision[field] !== undefined) profile[field] = revision[field];
        profile.publishedProfile = profileSnapshot(profile);
        profile.pendingRevision = undefined;
      } else if (action === 'reject') profile.pendingRevision = undefined;
      else {
        profile.pendingRevision.submittedAt = null;
        profile.markModified?.('pendingRevision');
      }
      await profile.save();
      await record(actorUserId, `TutorProfile.revision.${action}`, profile);
      return profile;
    },
  };
}
