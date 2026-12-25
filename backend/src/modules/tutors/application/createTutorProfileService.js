import { randomUUID } from 'node:crypto';
import { credentialFields, editableFields, fail, materialFields, profileSnapshot, validateForSubmission, validateProfileInput } from './profileRules.js';

export default function createTutorProfileService({ profiles, users, auditLog, documents, notifications, withTransaction = async (work) => work(undefined), clock = () => new Date() }) {
  const notificationByDecision = {
    approve: { eventType: 'TutorProfileApproved', message: 'Your tutor profile review was approved.' },
    reject: { eventType: 'TutorProfileRejected', message: 'Your tutor profile review was rejected.' },
    requestChanges: { eventType: 'TutorProfileChangesRequested', message: 'Changes were requested for your tutor profile.' },
  };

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
  async function dispatchDecisionNotification(revision, event) {
    if (!event?.notificationEvent || event.notificationDeliveredAt || typeof notifications?.create !== 'function') return;
    try {
      await notifications.create(event.notificationEvent);
      const deliveredAt = clock();
      if (typeof profiles.markRevisionNotificationDelivered === 'function') {
        await profiles.markRevisionNotificationDelivered(revision._id, event._id, deliveredAt);
      } else {
        event.notificationDeliveredAt = deliveredAt;
        await profiles.saveRevision(revision);
      }
    } catch {
      // The event remains on the revision and can be retried with the same decision.
    }
  }
  async function replayPriorDecision(profileId, decision, expectedSubmissionEventId) {
    const eventType = decision === 'approve' ? 'APPROVED' : decision === 'reject' ? 'REJECTED' : 'CORRECTION_REQUESTED';
    if (typeof profiles.findDecisionForSubmission !== 'function') return null;
    const revision = await profiles.findDecisionForSubmission(profileId, expectedSubmissionEventId, eventType);
    const event = revision?.revisionEvents?.find((item) =>
      item.eventType === eventType && String(item.submissionEventId) === String(expectedSubmissionEventId));
    if (!revision || !event) return null;
    await dispatchDecisionNotification(revision, event);
    return { profile: await profiles.findById(profileId), revision };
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
  function hasDocumentsAfterChanges({ current, changes }) {
    const retiredIds = new Set(changes
      .filter((change) => change.operation === 'remove' || change.operation === 'replace')
      .map((change) => String(change.documentId).toLowerCase()));
    const retainedDocuments = current.filter((document) => !retiredIds.has(String(document.id).toLowerCase()));
    const hasAddedDocuments = changes.some((change) => change.operation === 'add' || change.operation === 'replace');
    return retainedDocuments.length > 0 || hasAddedDocuments;
  }
  function documentIdsAfterChanges({ current, changes }) {
    const removedIds = new Set(changes
      .filter((change) => change.operation === 'remove' || change.operation === 'replace')
      .map((change) => String(change.documentId).toLowerCase()));
    const retainedIds = current
      .filter((document) => !removedIds.has(String(document.id).toLowerCase()))
      .map((document) => document.id);
    const addedIds = changes.flatMap((change) => {
      if (change.operation === 'add') return [change.documentId];
      if (change.operation === 'replace') return [change.replacementDocumentId];
      return [];
    });
    return [...new Set([...retainedIds, ...addedIds].map(String))];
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
      if (documentChanges !== undefined) revision.documentChanges = documentChanges;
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
    validateForSubmission(revision.proposedProfile, hasDocumentsAfterChanges(documentState));
    const requiresCredentialReview = revision.revisionType === 'InitialSubmission' || changesCredentials(revision);
    const eventType = revision.revisionEvents.some((event) => event.eventType === 'SUBMITTED' || event.eventType === 'RESUBMITTED') ? 'RESUBMITTED' : 'SUBMITTED';
    revision.status = 'Submitted';
    revision.submittedAt = clock();
    await documents.markDocumentsSubmitted(
      profile._id,
      documentIdsAfterChanges(documentState),
      { submittedAt: revision.submittedAt, revisionId: requiresCredentialReview ? revision._id : profile.credentialRevisionId, session },
    );
    revision.reviewerUserId = undefined;
    revision.reviewedAt = undefined;
    revision.decisionReason = undefined;
    const event = await addEvent(revision, eventType, actorUserId, { snapshot: { profile: revision.proposedProfile, documentChanges: revision.documentChanges } });
    await profiles.saveRevision(revision, { session });
    profile.currentRevisionId = revision._id;
    if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'Submitted';
    if (requiresCredentialReview) {
      profile.credentialStatus = 'Pending';
      profile.credentialRevisionId = revision._id;
    }
    await profiles.save(profile, { session });
    return { revision, event };
  }
  async function finalizeRevision(actorUserId, profileId, decision, reason, expectedSubmissionEventId) {
    if (!['approve', 'reject', 'requestChanges'].includes(decision)) fail('VALIDATION_FAILED', 'Decision must be approve, reject, or requestChanges.');
    if (!expectedSubmissionEventId) fail('SUBMISSION_EVENT_REQUIRED', 'Reload the pending revision and include its latest submissionEventId.', 400);
    const priorDecision = await replayPriorDecision(profileId, decision, expectedSubmissionEventId);
    if (priorDecision) return priorDecision;
    const result = await withTransaction(async (session) => {
      const profile = await profiles.findById(profileId, { session });
      if (!profile) fail('RESOURCE_NOT_FOUND', 'Tutor profile was not found.', 404);
      const revision = await currentRevision(profile, { session });
      if (!revision || revision.status !== 'Submitted') fail('INVALID_PROFILE_STATE', 'No submitted revision is awaiting review.', 409);
      const latestSubmission = [...revision.revisionEvents].reverse().find((event) => event.eventType === 'SUBMITTED' || event.eventType === 'RESUBMITTED');
      if (!latestSubmission || String(latestSubmission._id) !== String(expectedSubmissionEventId)) {
        fail('STALE_REVISION', 'This submission has changed. Reload the pending revision before deciding.', 409);
      }
      const user = await users.findById(profile.userId, { session });
      if (!user) fail('RESOURCE_NOT_FOUND', 'Tutor account was not found.', 404);
      const decidedAt = clock();
      if (decision === 'approve') {
        const documentState = await validateDocuments(profile, revision.documentChanges, session);
        validateForSubmission(revision.proposedProfile, hasDocumentsAfterChanges(documentState));
        if (revision.documentChanges.length) await documents.applyApprovedDocumentChanges(profile._id, revision.documentChanges, { session });
        const proposedFields = withoutRevisionFields(revision.proposedProfile);
        const fields = revision.revisionType === 'InitialSubmission'
          ? proposedFields
          : Object.fromEntries(Object.entries(proposedFields).filter(([field, value]) =>
            materialFields.includes(field)
              && JSON.stringify(value) !== JSON.stringify(revision.baseProfile?.[field]),
          ));
        for (const [field, value] of Object.entries(fields)) profile[field] = value;
        if (revision.proposedProfile.fullName !== undefined && JSON.stringify(revision.proposedProfile.fullName) !== JSON.stringify(revision.baseProfile?.fullName)) user.fullName = revision.proposedProfile.fullName;
        profile.publishedProfile = { ...profileSnapshot(profile), fullName: user.fullName };
        if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'Approved';
        revision.status = 'Approved';
      } else if (decision === 'reject') {
        const rejectedUploadIds = revision.documentChanges.flatMap((change) =>
          change.operation === 'add' ? [change.documentId]
            : change.operation === 'replace' ? [change.replacementDocumentId] : [],
        );
        await documents.scheduleRetentionAfterRevisionRejection(
          profile._id,
          rejectedUploadIds,
          { decidedAt, session },
        );
        revision.status = 'Rejected';
        if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'Rejected';
      } else {
        revision.status = 'CorrectionRequested';
        if (revision.revisionType === 'InitialSubmission') profile.approvalStatus = 'ChangesRequested';
      }
      revision.reviewerUserId = actorUserId;
      revision.reviewedAt = decidedAt;
      revision.decisionReason = reason;
      const eventType = decision === 'approve' ? 'APPROVED' : decision === 'reject' ? 'REJECTED' : 'CORRECTION_REQUESTED';
      const event = await addEvent(revision, eventType, actorUserId, { reason });
      event.submissionEventId = latestSubmission._id;
      event.notificationEvent = {
        userId: profile.userId,
        ...notificationByDecision[decision],
        relatedResourceType: 'tutorProfile',
        relatedResourceId: profile._id,
        deduplicationKey: `profile-revision:${revision._id}:${event._id}`,
      };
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
      return { profile, revision, decisionEventId: event._id };
    });
    const decisionEvent = result.revision.revisionEvents.find((event) => String(event._id) === String(result.decisionEventId));
    await dispatchDecisionNotification(result.revision, decisionEvent);
    return { profile: result.profile, revision: result.revision };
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
    async update(userId, input, documentChanges) {
      if (documentChanges !== undefined) validateDocumentChanges(documentChanges);
      validateProfileInput(input, { partial: true });
      if (!Object.keys(input).length && documentChanges === undefined) fail('VALIDATION_FAILED', 'At least one profile field or document change is required.');
      return withTransaction(async (session) => {
        const options = { session };
        const profile = await own(userId, options);
        if (profile.approvalStatus === 'Suspended' || profile.approvalStatus === 'Submitted') fail('INVALID_PROFILE_STATE', 'This profile cannot be edited in its current state.', 409);
        const user = await users.findById(userId, options);
        if (!user) fail('RESOURCE_NOT_FOUND', 'Tutor account was not found.', 404);
        const activeRevision = await currentRevision(profile, options);
        if (activeRevision?.revisionType === 'InitialSubmission' && ['Draft', 'CorrectionRequested'].includes(activeRevision.status)) {
          activeRevision.proposedProfile = { ...activeRevision.proposedProfile, ...withoutRevisionFields(input), ...(input.fullName !== undefined ? { fullName: input.fullName } : {}) };
          if (documentChanges !== undefined) activeRevision.documentChanges = documentChanges;
          await profiles.saveRevision(activeRevision, options);
          return activeRevision;
        }
        if (documentChanges !== undefined && activeRevision?.status === 'Submitted') fail('INVALID_PROFILE_STATE', 'Submitted document changes cannot be edited.', 409);
        const editableActiveRevision = activeRevision && ['Draft', 'CorrectionRequested'].includes(activeRevision.status);
        if (!Object.keys(input).length && documentChanges?.length === 0 && !editableActiveRevision) fail('VALIDATION_FAILED', 'There is no editable revision to clear document changes from.');
        const changed = Object.keys(input).filter((key) => key === 'fullName' ? input[key] !== user.fullName : JSON.stringify(profile[key]) !== JSON.stringify(input[key]));
        const material = changed.some((key) => materialFields.includes(key)) || (documentChanges?.length ?? 0) > 0 || (documentChanges !== undefined && editableActiveRevision);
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
          if (profile.approvalStatus === 'Approved') fail('INVALID_PROFILE_STATE', 'Create a material profile revision before submitting an approved profile.', 409);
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
      if (!profile) return { approvalStatus: 'Draft', credentialStatus: 'None', revision: null };
      const revision = await currentRevision(profile, {});
      return {
        approvalStatus: profile.approvalStatus,
        credentialStatus: profile.credentialStatus,
        revision: revision ? {
          id: revision._id,
          revisionNumber: revision.revisionNumber,
          status: revision.status,
          submittedAt: revision.submittedAt,
          reviewedAt: revision.reviewedAt,
          decisionReason: revision.decisionReason,
        } : null,
      };
    },
    async pending() {
      const revisions = await profiles.findPending();
      return revisions.filter((revision) => revision.tutorId && String(revision.tutorId.currentRevisionId) === String(revision._id))
        .map((revision) => ({
          profile: revision.tutorId,
          revision,
          submissionEventId: [...revision.revisionEvents].reverse().find((event) => event.eventType === 'SUBMITTED' || event.eventType === 'RESUBMITTED')?._id,
        }));
    },
    async decide(actorUserId, id, action, reason, expectedSubmissionEventId) { return finalizeRevision(actorUserId, id, action, reason, expectedSubmissionEventId); },
    async decideRevision(actorUserId, id, action, reason, expectedSubmissionEventId) { return finalizeRevision(actorUserId, id, action, reason, expectedSubmissionEventId); },
  };
}
