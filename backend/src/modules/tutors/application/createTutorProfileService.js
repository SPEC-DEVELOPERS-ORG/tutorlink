import { randomUUID } from 'node:crypto';
import { credentialFields, editableFields, fail, materialFields, profileSnapshot, validateForSubmission, validateProfileInput } from './profileRules.js';

export default function createTutorProfileService({ profiles, users, auditLog, documents, withTransaction = async (work) => work(undefined), clock = () => new Date() }) {
  async function own(userId, options) {
    const profile = await profiles.findByUserId(userId, options);
    if (!profile) fail('RESOURCE_NOT_FOUND', 'Tutor profile was not found.', 404);
    return profile;
  }
  async function addEvent(revision, eventType, actorUserId, { reason, snapshot } = {}) {
    const event = { eventType, actorUserId, timestamp: clock(), ...(reason ? { reason } : {}), ...(snapshot ? { snapshot } : {}) };
    revision.revisionEvents.push(event);
    return revision.revisionEvents.at(-1);
  }
  function withoutRevisionFields(input) {
    const profile = {};
    for (const field of editableFields) if (field !== 'fullName' && input[field] !== undefined) profile[field] = input[field];
    return profile;
  }
  function validateDocumentChanges(changes) {
    if (!Array.isArray(changes)) fail('VALIDATION_FAILED', 'documentChanges must be an array.');
    for (const [index, change] of changes.entries()) {
      if (!change || typeof change !== 'object' || !['add', 'replace', 'remove'].includes(change.operation)) fail('VALIDATION_FAILED', `documentChanges[${index}] has an invalid operation.`);
      if (change.operation === 'add' && !change.documentId) fail('VALIDATION_FAILED', `documentChanges[${index}].documentId is required.`);
      if (change.operation === 'remove' && !change.documentId) fail('VALIDATION_FAILED', `documentChanges[${index}].documentId is required.`);
      if (change.operation === 'replace' && (!change.documentId || !change.replacementDocumentId)) fail('VALIDATION_FAILED', `documentChanges[${index}] requires documentId and replacementDocumentId.`);
      const allowed = change.operation === 'replace' ? ['operation', 'documentId', 'replacementDocumentId'] : ['operation', 'documentId'];
      if (Object.keys(change).some((key) => !allowed.includes(key))) fail('VALIDATION_FAILED', `documentChanges[${index}] contains an unsupported field.`);
    }
  }
  function changesCredentials(revision) {
    return Object.keys(revision.proposedProfile ?? {}).some((field) =>
      credentialFields.has(field) && JSON.stringify(revision.proposedProfile[field]) !== JSON.stringify(revision.baseProfile?.[field]),
    ) || (revision.documentChanges?.length ?? 0) > 0;
  }
  function revisionSnapshot(profile, fullName, overrides = {}) {
    return { ...profileSnapshot(profile), fullName, ...overrides };
  }
  async function createRevision(profile, revisionType, { baseProfile, proposedProfile, documentChanges = [], actorUserId, session }) {
    const revisionNumber = await profiles.nextRevisionNumber(profile._id, { session });
    const revision = await profiles.createRevision({
      tutorId: profile._id,
      revisionNumber,
      revisionType,
      baseProfile,
      proposedProfile,
      documentChanges,
      status: 'Draft',
      revisionEvents: [{ eventType: 'CREATED', actorUserId, timestamp: clock() }],
    }, { session });
    profile.currentRevisionId = revision._id;
    await profiles.save(profile, { session });
    return revision;
  }
  async function currentRevision(profile, options) {
    return profiles.findCurrentRevision(profile, options);
  }
  async function validateDocuments(profile, changes, session) {
    if (!documents) fail('DOCUMENT_SERVICE_UNAVAILABLE', 'Tutor document review is not available.', 503);
    const current = await documents.getTutorDocuments(profile._id, { session });
    await documents.validatePendingDocumentChanges(profile._id, changes, { session });
    return { current, changes };
  }
  async function makePending(profile, user, input, documentChanges, actorUserId, session) {
    let revision = await currentRevision(profile, { session });
    if (revision) {
      if (!['Draft', 'CorrectionRequested'].includes(revision.status)) fail('INVALID_PROFILE_STATE', 'The current revision cannot be edited.', 409);
      revision.proposedProfile = { ...revision.proposedProfile, ...withoutRevisionFields(input), ...(input.fullName !== undefined ? { fullName: input.fullName } : {}) };
      revision.documentChanges = documentChanges.length ? documentChanges : revision.documentChanges;
      await profiles.saveRevision(revision, { session });
      return revision;
    }
    const currentName = user.fullName;
    const proposedProfile = revisionSnapshot(profile, currentName, { ...withoutRevisionFields(input), ...(input.fullName !== undefined ? { fullName: input.fullName } : {}) });
    const revisionType = profile.approvalStatus === 'Approved' ? 'MaterialUpdate' : 'InitialSubmission';
    return createRevision(profile, revisionType, { baseProfile: revisionSnapshot(profile, user.fullName), proposedProfile, documentChanges, actorUserId, session });
  }
  async function submitRevision(profile, revision, actorUserId, session) {
    if (!['Draft', 'CorrectionRequested'].includes(revision.status)) fail('INVALID_PROFILE_STATE', 'This revision cannot be submitted in its current state.', 409);
    const documentState = await validateDocuments(profile, revision.documentChanges, session);
    validateForSubmission(revision.proposedProfile, documentState.current.length > 0 || documentState.changes.some((change) => change.operation === 'add' || change.operation === 'replace'));
    const eventType = revision.revisionEvents.some((event) => event.eventType === 'SUBMITTED' || event.eventType === 'RESUBMITTED') ? 'RESUBMITTED' : 'SUBMITTED';
    revision.status = 'Submitted';
    revision.submittedAt = clock();
    revision.reviewerUserId = undefined;
    revision.reviewedAt = undefined;
    revision.decisionReason = undefined;
    const event = await addEvent(revision, eventType, actorUserId, { snapshot: { profile: revision.proposedProfile, documentChanges: revision.documentChanges } });
    await profiles.saveRevision(revision, { session });
    profile.currentRevisionId = revision._id;
    if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'Submitted';
    if (revision.revisionType === 'InitialSubmission' || changesCredentials(revision)) profile.credentialStatus = 'Pending';
    await profiles.save(profile, { session });
    return { revision, event };
  }
  async function finalizeRevision(actorUserId, profileId, decision, reason) {
    if (!['approve', 'reject', 'requestChanges'].includes(decision)) fail('VALIDATION_FAILED', 'Decision must be approve, reject, or requestChanges.');
    return withTransaction(async (session) => {
      const profile = await profiles.findById(profileId, { session });
      if (!profile) fail('RESOURCE_NOT_FOUND', 'Tutor profile was not found.', 404);
      const revision = await currentRevision(profile, { session });
      if (!revision || revision.status !== 'Submitted') fail('INVALID_PROFILE_STATE', 'No submitted revision is awaiting review.', 409);
      const user = await users.findById(profile.userId, { session });
      if (!user) fail('RESOURCE_NOT_FOUND', 'Tutor account was not found.', 404);
      if (decision === 'approve') {
        await validateDocuments(profile, revision.documentChanges, session);
        if (revision.documentChanges.length) await documents.applyApprovedDocumentChanges(profile._id, revision.documentChanges, { session });
        const fields = withoutRevisionFields(revision.proposedProfile);
        for (const [field, value] of Object.entries(fields)) profile[field] = value;
        if (revision.proposedProfile.fullName !== undefined) user.fullName = revision.proposedProfile.fullName;
        profile.publishedProfile = { ...fields, fullName: user.fullName, ratingAvg: profile.ratingAvg ?? 0, ratingCount: profile.ratingCount ?? 0 };
        if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'Approved';
        revision.status = 'Approved';
      } else if (decision === 'reject') {
        revision.status = 'Rejected';
        if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'Rejected';
      } else {
        revision.status = 'CorrectionRequested';
        if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'ChangesRequested';
      }
      revision.reviewerUserId = actorUserId;
      revision.reviewedAt = clock();
      revision.decisionReason = reason;
      const eventType = decision === 'approve' ? 'APPROVED' : decision === 'reject' ? 'REJECTED' : 'CORRECTION_REQUESTED';
      const event = await addEvent(revision, eventType, actorUserId, { reason });
      if (decision !== 'requestChanges') profile.currentRevisionId = undefined;
      await profiles.saveRevision(revision, { session });
      await profiles.save(profile, { session });
      if (decision === 'approve' && revision.proposedProfile.fullName !== undefined) await users.save(user, { session });
      await auditLog.create([{
        actorUserId,
        action: `TutorProfileRevision.${eventType}`,
        targetType: 'TutorProfile',
        targetId: profile._id,
        revisionId: revision._id,
        revisionEventId: event._id,
        outcome: 'Success',
        correlationId: randomUUID(),
      }], { session });
      return { profile, revision };
    });
  }

  return {
    async create(userId, input) {
      validateProfileInput(input);
      const user = await users.findById(userId);
      if (!user || user.role !== 'tutor') fail('FORBIDDEN', 'Only tutor accounts can create tutor profiles.', 403);
      if (input.fullName !== undefined && input.fullName !== user.fullName) fail('NAME_CHANGE_REQUIRES_REVIEW', 'Submit a name change through the profile review workflow.', 409);
      if (await profiles.findByUserId(userId)) fail('TUTOR_PROFILE_EXISTS', 'A tutor profile already exists for this account.', 409);
      return profiles.create({ ...withoutRevisionFields(input), userId, approvalStatus: 'Draft', credentialStatus: 'None' });
    },
    async getMine(userId) { return own(userId); },
    async update(userId, input, documentChanges = []) {
      validateDocumentChanges(documentChanges);
      validateProfileInput(input, { partial: true });
      if (!Object.keys(input).length && !documentChanges.length) fail('VALIDATION_FAILED', 'At least one profile field or document change is required.');
      return withTransaction(async (session) => {
        const options = { session };
        const profile = await own(userId, options);
        if (profile.approvalStatus === 'Suspended' || profile.approvalStatus === 'Submitted') fail('INVALID_PROFILE_STATE', 'This profile cannot be edited in its current state.', 409);
        const user = await users.findById(userId, options);
        if (!user) fail('RESOURCE_NOT_FOUND', 'Tutor account was not found.', 404);
        const activeRevision = await currentRevision(profile, options);
        if (activeRevision?.revisionType === 'InitialSubmission' && activeRevision.status === 'CorrectionRequested') {
          activeRevision.proposedProfile = { ...activeRevision.proposedProfile, ...withoutRevisionFields(input), ...(input.fullName !== undefined ? { fullName: input.fullName } : {}) };
          if (documentChanges.length) activeRevision.documentChanges = documentChanges;
          await profiles.saveRevision(activeRevision, options);
          return activeRevision;
        }
        const changed = Object.keys(input).filter((key) => key === 'fullName' ? input[key] !== user.fullName : JSON.stringify(profile[key]) !== JSON.stringify(input[key]));
        const material = changed.some((key) => materialFields.includes(key)) || documentChanges.length > 0;
        if ((material && ['Approved', 'ChangesRequested'].includes(profile.approvalStatus)) || (input.fullName !== undefined && input.fullName !== user.fullName)) {
          if (profile.approvalStatus === 'Approved') {
            const immediate = Object.fromEntries(changed.filter((field) => !materialFields.includes(field)).map((field) => [field, input[field]]));
            Object.assign(profile, immediate);
            profile.publishedProfile = { ...profile.publishedProfile, ...immediate };
            if (Object.keys(immediate).length) await profiles.save(profile, options);
          }
          return makePending(profile, user, input, documentChanges, userId, session);
        }
        const fields = withoutRevisionFields(input);
        Object.assign(profile, fields);
        if (profile.approvalStatus === 'Approved') profile.publishedProfile = { ...profile.publishedProfile, ...fields };
        await profiles.save(profile, options);
        return profile;
      });
    },
    async submit(userId) {
      return withTransaction(async (session) => {
        const profile = await own(userId, { session });
        const user = await users.findById(userId, { session });
        if (!user) fail('RESOURCE_NOT_FOUND', 'Tutor account was not found.', 404);
        if (profile.approvalStatus === 'Suspended' || profile.approvalStatus === 'Submitted') fail('INVALID_PROFILE_STATE', 'The profile cannot be submitted from its current state.', 409);
        let revision = await currentRevision(profile, { session });
        if (!revision) {
          const proposedProfile = revisionSnapshot(profile, user.fullName);
          const docs = await validateDocuments(profile, [], session);
          validateForSubmission(proposedProfile, docs.current.length > 0);
          revision = await profiles.createRevision({
            tutorId: profile._id,
            revisionNumber: await profiles.nextRevisionNumber(profile._id, { session }),
            revisionType: 'InitialSubmission',
            baseProfile: {},
            proposedProfile,
            documentChanges: [],
            status: 'Draft',
            revisionEvents: [{ eventType: 'CREATED', actorUserId: userId, timestamp: clock() }],
          }, { session });
          profile.currentRevisionId = revision._id;
        }
        const submitted = await submitRevision(profile, revision, userId, session);
        await auditLog.create([{
          actorUserId: userId,
          action: `TutorProfileRevision.${submitted.event.eventType}`,
          targetType: 'TutorProfile',
          targetId: profile._id,
          revisionId: revision._id,
          revisionEventId: submitted.event._id,
          outcome: 'Success',
          correlationId: randomUUID(),
        }], { session });
        return { profile, revision };
      });
    },
    async reviewStatus(userId) {
      const profile = await profiles.findByUserId(userId);
      return profile ? { approvalStatus: profile.approvalStatus, credentialStatus: profile.credentialStatus } : { approvalStatus: 'Draft', credentialStatus: 'None' };
    },
    async pending() {
      const revisions = await profiles.findPending();
      return revisions.filter((revision) => revision.tutorId && String(revision.tutorId.currentRevisionId) === String(revision._id))
        .map((revision) => ({ profile: revision.tutorId, revision }));
    },
    async decide(actorUserId, id, action, reason) { return finalizeRevision(actorUserId, id, action, reason); },
    async decideRevision(actorUserId, id, action, reason) { return finalizeRevision(actorUserId, id, action, reason); },
  };
}
