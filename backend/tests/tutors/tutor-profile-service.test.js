import test from 'node:test';
import assert from 'node:assert/strict';
import createTutorProfileService from '../../src/modules/tutors/application/createTutorProfileService.js';

const valid = {
  category: 'CurrentUniversityStudent', education: 'BSc', institution: 'Jimma University',
  experienceYears: 2, subjects: ['Math'], gradeLevels: ['Grade 8'], languages: ['English'],
  serviceAreas: ['Jimma Center'], availability: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '11:00' }],
  rates: { amount: 100, pricingUnit: 'hour', currency: 'ETB' },
};

function setup({ existingProfile = null, documents = [{ id: 'doc-1' }], failNotification = false } = {}) {
  const userId = 'user-1';
  let profile = existingProfile;
  let currentDocuments = documents;
  const revisions = new Map();
  let revisionSequence = 0;
  const audit = [];
  const notifications = [];
  let shouldFailNotification = failNotification;
  const appliedDocuments = [];
  const submittedDocumentMarks = [];
  const rejectedDocumentRetentionSchedules = [];
  const profiles = {
    findByUserId: async () => profile,
    findById: async () => profile,
    findCurrentRevision: async (owner) => revisions.get(String(owner.currentRevisionId)) ?? null,
    findDecisionForSubmission: async (tutorId, submissionEventId, eventType) => [...revisions.values()].find((revision) =>
      String(revision.tutorId) === String(tutorId) && revision.revisionEvents.some((event) =>
        event.eventType === eventType && String(event.submissionEventId) === String(submissionEventId))) ?? null,
    markRevisionNotificationDelivered: async (revisionId, decisionEventId, deliveredAt) => {
      const revision = revisions.get(String(revisionId));
      const event = revision?.revisionEvents.find((item) => String(item._id) === String(decisionEventId));
      if (event) event.notificationDeliveredAt = deliveredAt;
    },
    nextRevisionNumber: async (tutorId) => [...revisions.values()].filter((revision) => revision.tutorId === tutorId).length + 1,
    create: async (value) => { profile = { ...value, _id: 'tutor-1', save: async () => {} }; return profile; },
    save: async (value) => { profile = value; return value; },
    createRevision: async (value) => {
      const events = [];
      events.push = (event) => {
        event._id ??= `event-${events.length + 1}`;
        return Array.prototype.push.call(events, event);
      };
      const revision = { ...value, _id: `revision-${++revisionSequence}`, revisionEvents: events, save: async () => {} };
      revisions.set(revision._id, revision);
      return revision;
    },
    saveRevision: async (revision) => { revisions.set(revision._id, revision); return revision; },
    findPending: async () => [...revisions.values()].map((revision) => ({ ...revision, tutorId: profile })),
  };
  const user = { _id: userId, role: 'tutor', fullName: 'Aster Tutor', save: async () => {} };
  const service = createTutorProfileService({
    profiles,
    users: { findById: async () => user, save: async () => {} },
    auditLog: { create: async (records) => { audit.push(...records); } },
    notifications: {
      create: async (notification) => {
        if (shouldFailNotification) throw new Error('notification unavailable');
        notifications.push(notification);
      },
    },
    documents: {
      getTutorDocuments: async () => currentDocuments,
      validatePendingDocumentChanges: async () => {},
      markDocumentsSubmitted: async (tutorId, documentIds, options) => {
        submittedDocumentMarks.push({ tutorId, documentIds, options });
      },
      scheduleRetentionAfterRevisionRejection: async (tutorId, documentIds, options) => {
        rejectedDocumentRetentionSchedules.push({ tutorId, documentIds, options });
      },
      applyApprovedDocumentChanges: async (_tutorId, changes) => appliedDocuments.push(...changes),
    },
    withTransaction: async (work) => work({ id: 'session-1' }),
  });
  return {
    service,
    profiles,
    revisions,
    audit,
    notifications,
    appliedDocuments,
    submittedDocumentMarks,
    rejectedDocumentRetentionSchedules,
    userId,
    user,
    setDocuments(value) { currentDocuments = value; },
    setNotificationFailure(value) { shouldFailNotification = value; },
    get profile() { return profile; },
  };
}

function latestSubmissionId(revision) {
  return [...revision.revisionEvents].reverse().find((event) => event.eventType === 'SUBMITTED' || event.eventType === 'RESUBMITTED')._id;
}

function decide(context, action, reason, revision) {
  const current = revision ?? [...context.revisions.values()].find((item) => item._id === context.profile.currentRevisionId);
  return context.service.decide('admin-1', 'tutor-1', action, reason, latestSubmissionId(current));
}

test('tutor creates a Draft profile; duplicate profile creation is rejected', async () => {
  const context = setup({ documents: [] });
  const profile = await context.service.create(context.userId, valid);
  assert.equal(profile.approvalStatus, 'Draft');
  assert.equal(profile.credentialStatus, 'None');
  await assert.rejects(context.service.create(context.userId, valid), { code: 'TUTOR_PROFILE_EXISTS' });
});

test('creation rejects missing required fields and non-tutor accounts', async () => {
  const context = setup({ documents: [] });
  await assert.rejects(context.service.create(context.userId, { category: valid.category }), { code: 'VALIDATION_FAILED' });
  const service = createTutorProfileService({ profiles: { findByUserId: async () => null }, users: { findById: async () => ({ role: 'parent' }) } });
  await assert.rejects(service.create(context.userId, valid), { code: 'FORBIDDEN' });
});

test('profile input rejects categories outside the shared category list', async () => {
  const context = setup({ documents: [] });
  await assert.rejects(
    context.service.create(context.userId, { ...valid, category: 'UnlistedTutorCategory' }),
    { code: 'VALIDATION_FAILED' },
  );
  await assert.rejects(
    context.service.update(context.userId, { category: 'UnlistedTutorCategory' }),
    { code: 'VALIDATION_FAILED' },
  );
});

test('initial submission creates a revision and approval publishes without verifying credentials', async () => {
  const context = setup({ documents: [{ id: 'doc-1' }] });
  await context.service.create(context.userId, valid);
  const result = await context.service.submit(context.userId);
  assert.equal(result.revision.status, 'Submitted');
  assert.equal(result.profile.approvalStatus, 'Submitted');
  assert.deepEqual(context.submittedDocumentMarks[0], {
    tutorId: 'tutor-1',
    documentIds: ['doc-1'],
    options: { submittedAt: result.revision.submittedAt, revisionId: result.revision._id, session: { id: 'session-1' } },
  });
  const decision = await decide(context, 'approve', undefined, result.revision);
  assert.equal(decision.profile.approvalStatus, 'Approved');
  assert.equal(decision.profile.credentialStatus, 'Pending');
  assert.equal(decision.profile.publishedProfile.fullName, 'Aster Tutor');
  assert.equal(decision.revision.status, 'Approved');
  assert.equal(context.audit.length, 2);
  assert.equal(context.notifications.length, 1);
  assert.equal(context.notifications[0].userId, context.userId);
  assert.equal(context.notifications[0].eventType, 'TutorProfileApproved');
  assert.match(context.notifications[0].deduplicationKey, /^profile-revision:revision-1:event-/);
});

test('non-credential submissions preserve the active credential evidence binding', async () => {
  const context = setup({ existingProfile: {
    ...valid,
    _id: 'tutor-1',
    userId: 'user-1',
    approvalStatus: 'Approved',
    credentialStatus: 'Verified',
    credentialRevisionId: 'credential-revision-1',
    publishedProfile: { ...valid, fullName: 'Aster Tutor' },
    save: async () => {},
  } });

  await context.service.update(context.userId, { fullName: 'Aster Newname' });
  const submitted = await context.service.submit(context.userId);

  assert.equal(context.profile.credentialRevisionId, 'credential-revision-1');
  assert.equal(context.profile.credentialStatus, 'Verified');
  assert.equal(context.submittedDocumentMarks.at(-1).options.revisionId, 'credential-revision-1');
  assert.equal(submitted.revision.status, 'Submitted');
});

test('failed profile decision notification can replay after the Submitted guard closes', async () => {
  const context = setup({ failNotification: true });
  await context.service.create(context.userId, valid);
  const submission = await context.service.submit(context.userId);
  const submissionEventId = latestSubmissionId(submission.revision);

  const firstResult = await context.service.decide(
    'admin-1', 'tutor-1', 'approve', undefined, submissionEventId,
  );
  const decisionEvent = firstResult.revision.revisionEvents.at(-1);
  assert.equal(decisionEvent.eventType, 'APPROVED');
  assert.equal(decisionEvent.notificationDeliveredAt, undefined);
  assert.equal(context.notifications.length, 0);

  context.setNotificationFailure(false);
  const retryResult = await context.service.decide(
    'admin-1', 'tutor-1', 'approve', undefined, submissionEventId,
  );

  assert.equal(retryResult.revision.status, 'Approved');
  assert.equal(context.notifications.length, 1);
  assert.equal(context.notifications[0].deduplicationKey, decisionEvent.notificationEvent.deduplicationKey);
  assert.ok(decisionEvent.notificationDeliveredAt instanceof Date);
});

test('minor edits publish immediately; material edits use a ProfileRevision', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid, fullName: 'Aster Tutor' }, save: async () => {} } });
  await context.service.update(context.userId, { description: 'Updated bio' });
  assert.equal(context.profile.publishedProfile.description, 'Updated bio');
  const revision = await context.service.update(context.userId, { institution: 'New Institution' });
  assert.equal(revision.status, 'Draft');
  assert.equal(revision.revisionType, 'MaterialUpdate');
  assert.equal(context.profile.publishedProfile.institution, 'Jimma University');
});

test('PATCH rejects non-numeric rate amounts and unsupported nested public fields', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', publishedProfile: { ...valid }, save: async () => {} } });
  for (const [input, expectedField] of [
    [{ rates: { amount: '120', pricingUnit: 'hour', currency: 'ETB' } }, 'rates.amount'],
    [{ rates: { amount: 120, pricingUnit: 'hour', currency: 'ETB', internalNote: 'private' } }, 'rates.internalNote'],
    [{ availability: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00', internalNote: 'private' }] }, 'availability[0].internalNote'],
  ]) {
    await assert.rejects(
      context.service.update(context.userId, input),
      (error) => error.code === 'VALIDATION_FAILED' && error.errors.some((entry) => entry.field === expectedField),
    );
  }
  assert.equal(context.profile.publishedProfile.rates.amount, 100);
});

test('PATCH rejects invalid availability windows with field-level errors', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', publishedProfile: { ...valid }, save: async () => {} } });
  for (const [window, expectedField] of [
    [{ dayOfWeek: 'Monday', startTime: '09:00' }, 'availability[0].endTime'],
    [{ dayOfWeek: 'Funday', startTime: '09:00', endTime: '10:00' }, 'availability[0].dayOfWeek'],
    [{ dayOfWeek: 'Monday', startTime: '9:00', endTime: '10:00' }, 'availability[0].startTime'],
    [{ dayOfWeek: 'Monday', startTime: '10:00', endTime: '10:00' }, 'availability[0].endTime'],
  ]) {
    await assert.rejects(
      context.service.update(context.userId, { availability: [window] }),
      (error) => error.code === 'VALIDATION_FAILED' && error.errors.some((entry) => entry.field === expectedField),
    );
  }
  assert.deepEqual(context.profile.publishedProfile.availability, valid.availability);
});

test('name changes remain pending until approval, then update User and published snapshot', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid, fullName: 'Aster Tutor' }, save: async () => {} } });
  const revision = await context.service.update(context.userId, { fullName: 'New Name' });
  assert.equal(context.user.fullName, 'Aster Tutor');
  assert.equal(context.profile.publishedProfile.fullName, 'Aster Tutor');
  const submitted = await context.service.submit(context.userId);
  const approved = await decide(context, 'approve', undefined, submitted.revision);
  assert.equal(approved.profile.publishedProfile.fullName, 'New Name');
  assert.equal(context.user.fullName, 'New Name');
  assert.equal(approved.revision._id, revision._id);
});

test('correction and resubmission reuse the revision and preserve submitted snapshots', async () => {
  const context = setup({ documents: [{ id: 'doc-1' }] });
  await context.service.create(context.userId, valid);
  const submitted = await context.service.submit(context.userId);
  await decide(context, 'requestChanges', 'Please correct the institution.', submitted.revision);
  assert.equal(context.notifications[0].eventType, 'TutorProfileChangesRequested');
  const edited = await context.service.update(context.userId, { institution: 'Corrected University' });
  assert.equal(edited._id, submitted.revision._id);
  const resubmitted = await context.service.submit(context.userId);
  assert.equal(resubmitted.revision.revisionEvents.filter((event) => event.eventType === 'SUBMITTED' || event.eventType === 'RESUBMITTED').length, 2);
  assert.equal(resubmitted.revision.revisionEvents.at(-1).snapshot.profile.institution, 'Corrected University');
});

test('rejected material revisions remain immutable history and leave published data unchanged', async () => {
  const context = setup({
    existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid, fullName: 'Aster Tutor' }, save: async () => {} },
    documents: [{ id: 'unchanged-doc' }, { id: 'removed-doc' }, { id: 'added-doc' }, { id: 'replacement-doc' }],
  });
  const revision = await context.service.update(context.userId, { institution: 'Proposed University' }, [
    { operation: 'remove', documentId: 'removed-doc' },
    { operation: 'add', documentId: 'added-doc' },
    { operation: 'replace', documentId: 'replacement-doc', replacementDocumentId: 'replacement-upload' },
  ]);
  await context.service.submit(context.userId);
  const rejected = await decide(context, 'reject', 'Not supported by documents.');
  assert.deepEqual(context.rejectedDocumentRetentionSchedules, [{
    tutorId: 'tutor-1',
    documentIds: ['added-doc', 'replacement-upload'],
    options: { decidedAt: rejected.revision.reviewedAt, session: { id: 'session-1' } },
  }]);
  assert.equal(rejected.revision._id, revision._id);
  assert.equal(rejected.revision.status, 'Rejected');
  assert.equal(rejected.profile.publishedProfile.institution, 'Jimma University');
});

test('document changes validate operation shape and do not publish before approval', async () => {
  const context = setup({
    existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} },
    documents: [{ id: 'doc-1' }, { id: 'doc-2' }],
  });
  await assert.rejects(context.service.update(context.userId, {}, [{ operation: 'remove' }]), { code: 'VALIDATION_FAILED' });
  const revision = await context.service.update(context.userId, {}, [{ operation: 'remove', documentId: 'doc-1' }]);
  assert.equal(revision.documentChanges[0].operation, 'remove');
  assert.deepEqual(context.appliedDocuments, []);
  await context.service.submit(context.userId);
  assert.deepEqual(context.submittedDocumentMarks.at(-1).documentIds, ['doc-2']);
  await decide(context, 'approve');
  assert.deepEqual(context.appliedDocuments, [{ operation: 'remove', documentId: 'doc-1' }]);
  assert.equal(context.profile.credentialStatus, 'Pending');
});

test('submission rejects a revision that removes the tutor\'s last supporting document', async () => {
  const context = setup({
    existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} },
    documents: [{ id: 'doc-1' }],
  });
  await context.service.update(context.userId, {}, [{ operation: 'remove', documentId: 'doc-1' }]);

  await assert.rejects(
    context.service.submit(context.userId),
    { code: 'PROFILE_INCOMPLETE' },
  );
  assert.equal(context.profile.approvalStatus, 'Approved');
  assert.deepEqual(context.appliedDocuments, []);
});

test('approval rechecks that a supporting document remains after revision removals', async () => {
  const context = setup({
    existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} },
    documents: [{ id: 'doc-1' }, { id: 'doc-2' }],
  });
  await context.service.update(context.userId, {}, [{ operation: 'remove', documentId: 'doc-1' }]);
  const submitted = await context.service.submit(context.userId);
  context.setDocuments([{ id: 'doc-1' }]);

  await assert.rejects(
    decide(context, 'approve', undefined, submitted.revision),
    { code: 'PROFILE_INCOMPLETE' },
  );
  assert.equal(submitted.revision.status, 'Submitted');
  assert.equal(context.profile.approvalStatus, 'Approved');
  assert.deepEqual(context.appliedDocuments, []);
});

test('an explicit empty documentChanges list cancels a queued removal', async () => {
  const context = setup({
    existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} },
    documents: [{ id: 'doc-1' }, { id: 'doc-2' }],
  });
  const revision = await context.service.update(context.userId, {}, [{ operation: 'remove', documentId: 'doc-1' }]);
  const cleared = await context.service.update(context.userId, {}, []);
  assert.equal(cleared._id, revision._id);
  assert.deepEqual(cleared.documentChanges, []);
  await context.service.update(context.userId, {}, [{ operation: 'remove', documentId: 'doc-1' }]);
  const clearedAlongsideProfileEdit = await context.service.update(context.userId, { description: 'Keep this minor edit' }, []);
  assert.deepEqual(clearedAlongsideProfileEdit.documentChanges, []);
  assert.equal(context.profile.publishedProfile.description, 'Keep this minor edit');
  const submitted = await context.service.submit(context.userId);
  await decide(context, 'approve', undefined, submitted.revision);
  assert.deepEqual(context.appliedDocuments, []);
});

test('an explicit empty documentChanges list clears an initial correction revision', async () => {
  const context = setup({ documents: [{ id: 'doc-1' }, { id: 'doc-2' }] });
  await context.service.create(context.userId, valid);
  const initial = await context.service.submit(context.userId);
  await decide(context, 'requestChanges', 'Correct the profile.', initial.revision);
  const revision = await context.service.update(context.userId, {}, [{ operation: 'remove', documentId: 'doc-1' }]);
  const cleared = await context.service.update(context.userId, { institution: 'Corrected University' }, []);
  assert.equal(cleared._id, revision._id);
  assert.deepEqual(cleared.documentChanges, []);
  assert.equal(cleared.proposedProfile.institution, 'Corrected University');
});

test('later edits update a Draft initial revision proposal', async () => {
  const context = setup({ documents: [{ id: 'doc-1' }] });
  await context.service.create(context.userId, valid);
  const revision = await context.service.update(context.userId, { fullName: 'New Name' });
  const updated = await context.service.update(context.userId, { institution: 'Updated University' });
  assert.equal(updated._id, revision._id);
  assert.equal(updated.proposedProfile.institution, 'Updated University');
  const submitted = await context.service.submit(context.userId);
  const approved = await decide(context, 'approve', undefined, submitted.revision);
  assert.equal(approved.profile.publishedProfile.institution, 'Updated University');
});

test('material approval preserves a minor edit made after submission', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid, fullName: 'Aster Tutor' }, save: async () => {} } });
  await context.service.update(context.userId, { institution: 'Proposed University' });
  const submitted = await context.service.submit(context.userId);
  await context.service.update(context.userId, { rates: { amount: 200, pricingUnit: 'hour', currency: 'ETB' } });
  const approved = await decide(context, 'approve', undefined, submitted.revision);
  assert.equal(approved.profile.institution, 'Proposed University');
  assert.equal(approved.profile.rates.amount, 200);
  assert.equal(approved.profile.publishedProfile.rates.amount, 200);
});

test('material approval never restores a stale minor field copied into a revision', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid, fullName: 'Aster Tutor' }, save: async () => {} } });
  await context.service.update(context.userId, { institution: 'First Proposed University' });
  await context.service.update(context.userId, {
    category: 'UniversityGraduate',
    rates: { amount: 150, pricingUnit: 'hour', currency: 'ETB' },
  });
  const submitted = await context.service.submit(context.userId);
  await context.service.update(context.userId, { rates: { amount: 200, pricingUnit: 'hour', currency: 'ETB' } });

  const approved = await decide(context, 'approve', undefined, submitted.revision);

  assert.equal(approved.profile.category, 'UniversityGraduate');
  assert.equal(approved.profile.rates.amount, 200);
  assert.equal(approved.profile.publishedProfile.rates.amount, 200);
});

test('an approved profile cannot be submitted again without a material revision', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} } });
  await assert.rejects(context.service.submit(context.userId), { code: 'INVALID_PROFILE_STATE' });
  assert.equal(context.profile.approvalStatus, 'Approved');
  assert.equal(context.profile.credentialStatus, 'Verified');
});

test('decision requires the latest submission event and rejects a stale submission', async () => {
  const context = setup({ documents: [{ id: 'doc-1' }] });
  await context.service.create(context.userId, valid);
  const first = await context.service.submit(context.userId);
  const firstSubmissionId = latestSubmissionId(first.revision);
  await context.service.decide('admin-1', 'tutor-1', 'requestChanges', 'Please correct the institution.', firstSubmissionId);
  await context.service.update(context.userId, { institution: 'Resubmitted University' });
  const resubmitted = await context.service.submit(context.userId);
  await assert.rejects(
    context.service.decide('admin-1', 'tutor-1', 'approve', undefined, firstSubmissionId),
    { code: 'STALE_REVISION' },
  );
  const approved = await decide(context, 'approve', undefined, resubmitted.revision);
  assert.equal(approved.profile.approvalStatus, 'Approved');
});

test('review status exposes the active revision state and correction reason', async () => {
  const context = setup({ documents: [{ id: 'doc-1' }] });
  await context.service.create(context.userId, valid);
  const submitted = await context.service.submit(context.userId);
  await decide(context, 'requestChanges', 'Please correct the institution.', submitted.revision);
  const status = await context.service.reviewStatus(context.userId);
  assert.equal(status.approvalStatus, 'ChangesRequested');
  assert.equal(status.credentialStatus, 'Pending');
  assert.equal(status.revision.status, 'CorrectionRequested');
  assert.equal(status.revision.decisionReason, 'Please correct the institution.');
});

test('invalid tutor categories are rejected before a revision is stored', async () => {
  const context = setup({ existingProfile: { ...valid, _id: 'tutor-1', userId: 'user-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} } });
  await assert.rejects(context.service.update(context.userId, { category: 'invalid' }), { code: 'VALIDATION_FAILED' });
  assert.equal(context.revisions.size, 0);
});
