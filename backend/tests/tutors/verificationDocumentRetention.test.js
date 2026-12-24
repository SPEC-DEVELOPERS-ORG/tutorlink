import assert from 'node:assert/strict';
import test from 'node:test';
import createVerificationDocumentService from '../../src/modules/tutor-verification/application/verificationDocumentService.js';

const oldDate = new Date('2026-01-01T00:00:00.000Z');
const tutor = { _id: 'tutor-id', userId: 'user-id', category: 'CurrentUniversityStudent' };

function query(value) {
  return {
    select() { return this; },
    lean() { return this; },
    exec: async () => value,
  };
}

function createService({
  document,
  reportHold = false,
  authorityHold = false,
  retentionCandidates = [],
  failCleanupEnqueue = false,
  deadlineChangedAfterSelection = false,
  claimedJob = null,
  workerMayDelete = true,
  deletionStarted = false,
  authorityHoldResponses = [],
  failCleanupAudit = false,
} = {}) {
  const audit = [];
  const transactionSessions = [];
  let auditSession;
  const cleanupJobs = [];
  const documentUpdates = [];
  let retentionFilter;
  let downloads = 0;
  const deletions = [];
  const jobRecords = claimedJob ? [{ ...claimedJob }] : [];
  const createdHolds = [];
  let jobToClaim = claimedJob;
  const service = createVerificationDocumentService({
    TutorProfile: {
      findOne: () => query(tutor),
      findById: () => query(tutor),
    },
    VerificationDocument: {
      findOne: () => query(document),
      findById: () => query(document),
      exists: async (filter) => Boolean(
        deletionStarted && filter.retentionDeletionStartedAt,
      ),
      updateOne: async (filter, update) => {
        if (deadlineChangedAfterSelection && filter.$or && filter.storageState === 'Available') {
          return { modifiedCount: 0 };
        }
        if (update.$set?.retentionDeletionStartedAt) {
          assert.ok(filter.retentionHoldRevision !== undefined);
          if (workerMayDelete) documentUpdates.push(update);
          return {
            matchedCount: workerMayDelete ? 1 : 0,
            modifiedCount: workerMayDelete ? 1 : 0,
          };
        }
        documentUpdates.push(update);
        return { modifiedCount: 1 };
      },
      updateMany: async (filter, update) => {
        if (update.$inc?.retentionHoldRevision) documentUpdates.push(update);
        return { matchedCount: 1, modifiedCount: 1 };
      },
      find: (filter) => {
        if (filter.storageState === 'Available') retentionFilter = filter;
        return {
          select() { return this; },
          sort() { return this; },
          limit() { return this; },
          lean() { return this; },
          exec: async () => filter.storageState === 'Uploading' ? [] : retentionCandidates,
        };
      },
      findOne: () => query(document),
    },
    StorageCleanupJob: {
      updateOne: async (filter, update) => {
        if (failCleanupEnqueue && update.$setOnInsert?.reason === 'Retention') throw new Error('queue unavailable');
        cleanupJobs.push(update);
        const existing = jobRecords.find((job) => job.objectKey === filter.objectKey || job._id === filter._id);
        if (existing) Object.assign(existing, update.$set);
        return { modifiedCount: 1 };
      },
      find: (filter) => ({ limit() { return this; }, lean() { return this; }, exec: async () => jobRecords.filter((job) => job.status === filter.status && job.lastErrorCode === filter.lastErrorCode) }),
      findOneAndUpdate: () => ({ exec: async () => {
        const job = jobToClaim;
        jobToClaim = null;
        return job?.status && job.status !== 'Pending' ? null : job;
      } }),
      exists: () => ({ session: async () => true }),
      countDocuments: async () => 0,
    },
    DocumentRetentionHold: {
      exists: async () => authorityHoldResponses.length
        ? authorityHoldResponses.shift()
        : authorityHold,
      create: async ([hold]) => {
        createdHolds.push(hold);
        return [{ ...hold, _id: 'hold-id' }];
      },
    },
    Report: { exists: async () => reportHold },
    AuditLog: { create: async (entries, options) => {
      const records = Array.isArray(entries) ? entries : [entries];
      const cleanupAudit = records.some((entry) => entry.action === 'VerificationDocument.Deleted');
      if (cleanupAudit) {
        auditSession = options?.session;
        if (failCleanupAudit) {
          failCleanupAudit = false;
          throw new Error('cleanup audit unavailable');
        }
      }
      audit.push(...records);
    } },
    withDatabaseTransaction: async (callback) => {
      const previousUpdates = documentUpdates.length;
      const previousCleanupJobs = cleanupJobs.length;
      const session = { id: `session-${transactionSessions.length + 1}` };
      transactionSessions.push(session);
      try {
        return await callback(session);
      } catch (error) {
        documentUpdates.length = previousUpdates;
        cleanupJobs.length = previousCleanupJobs;
        throw error;
      }
    },
    storage: {
      delete: async ({ objectKey }) => { deletions.push(objectKey); },
      download: async () => {
        downloads += 1;
        return { stream: {}, contentType: 'application/pdf', sizeBytes: 10 };
      },
    },
    maxUploadBytes: 10_485_760,
  });
  return {
    service,
    audit,
    transactionSessions,
    auditSession: () => auditSession,
    cleanupJobs,
    documentUpdates,
    createdHolds,
    downloads: () => downloads,
    deletions,
    retentionFilter: () => retentionFilter,
  };
}

test('retention hooks schedule review, replacement, and tutor closure deletion 30 days later', async () => {
  const updates = [];
  const service = createVerificationDocumentService({
    TutorProfile: {},
    VerificationDocument: {
      updateOne: async (filter, update) => { updates.push(update.$set.retentionDueAt); return { modifiedCount: 1 }; },
      updateMany: async (filter, update) => { updates.push(update.$set.retentionDueAt); return { modifiedCount: 1 }; },
    },
    StorageCleanupJob: {},
    withDatabaseTransaction: async (callback) => callback({}),
    storage: {},
    maxUploadBytes: 10_485_760,
  });
  const decidedAt = new Date('2026-06-01T00:00:00.000Z');
  await service.scheduleRetentionAfterReview({ documentId: 'doc', decidedAt });
  await service.scheduleRetentionAfterReplacement({ documentId: 'doc', decidedAt });
  await service.scheduleRetentionAfterTutorClosure({ tutorId: 'tutor', eventAt: decidedAt });
  assert.deepEqual(updates, Array(3).fill(new Date('2026-07-01T00:00:00.000Z')));
});

test('rejected submitted uploads get a deadline 30 days after the decision in the supplied session', async () => {
  const tutorId = '65a000000000000000000020';
  const uploadIds = ['65a000000000000000000021', '65a000000000000000000022'];
  const session = { id: 'rejection-session' };
  const updates = [];
  const service = createVerificationDocumentService({
    TutorProfile: {},
    VerificationDocument: {
      updateMany: async (...args) => { updates.push(args); return { modifiedCount: uploadIds.length }; },
    },
    StorageCleanupJob: {},
    withDatabaseTransaction: async (callback) => callback(session),
    storage: {},
    maxUploadBytes: 10_485_760,
  });
  const decidedAt = new Date('2026-06-01T00:00:00.000Z');

  await service.scheduleRetentionAfterRevisionRejection(tutorId, uploadIds, { decidedAt, session });

  assert.deepEqual(updates, [[
    { _id: { $in: uploadIds }, tutorId, status: 'Pending', storageState: 'Available' },
    { $set: { retentionDueAt: new Date('2026-07-01T00:00:00.000Z') } },
    { session },
  ]]);
});

test('expired content is denied unless an active retention hold applies', async () => {
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageState: 'Available',
    storageKey: 'private/key', status: 'Pending', uploadedAt: oldDate,
  };
  const denied = createService({ document });
  await assert.rejects(denied.service.getOwnDocumentContent('user-id', 'doc-id'), {
    code: 'DOCUMENT_NOT_FOUND',
  });
  assert.equal(denied.downloads(), 0);
  assert.equal(denied.audit[0].outcome, 'Denied');

  const held = createService({ document, reportHold: true });
  await held.service.getOwnDocumentContent('user-id', 'doc-id');
  assert.equal(held.downloads(), 1);
});

test('content remains readable when an active hold protects a queued retention deletion', async () => {
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageState: 'CleanupPending',
    storageKey: 'private/key', status: 'Pending', uploadedAt: oldDate,
  };
  const held = createService({ document, reportHold: true });

  await held.service.getOwnDocumentContent('user-id', 'doc-id');
  await held.service.getTutorDocumentContent(tutor._id, 'doc-id', 'admin-id');
  assert.equal(held.downloads(), 2);

  const unheld = createService({ document });
  await assert.rejects(unheld.service.getOwnDocumentContent('user-id', 'doc-id'), {
    code: 'DOCUMENT_NOT_FOUND',
  });
  assert.equal(unheld.downloads(), 0);
});

test('administrator document reads are audit logged', async () => {
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageState: 'Available',
    storageKey: 'private/key', documentType: 'StudentEnrollmentProof', status: 'Pending',
  };
  const { service, audit } = createService({ document });
  await service.getTutorDocumentContent(tutor._id, 'doc-id', 'admin-id');
  assert.equal(audit.length, 1);
  assert.equal(audit[0].outcome, 'Allowed');
  assert.equal(audit[0].targetId, 'doc-id');
});

test('cleanup queues due retention documents and leaves hold enforcement to the cleanup worker', async () => {
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageKey: 'private/key',
    status: 'Pending', storageState: 'Available', uploadedAt: oldDate,
  };
  const held = createService({ retentionCandidates: [document], authorityHold: true });
  const heldResult = await held.service.runCleanupBatch({ now: new Date('2026-06-01T00:00:00.000Z') });
  assert.equal(heldResult.retentionQueued, 1);
  assert.equal(held.documentUpdates[0].$set.storageState, 'CleanupPending');

  const due = createService({ retentionCandidates: [document] });
  const dueResult = await due.service.runCleanupBatch({ now: new Date('2026-06-01T00:00:00.000Z') });
  assert.equal(dueResult.retentionQueued, 1);
  assert.equal(due.documentUpdates[0].$set.storageState, 'CleanupPending');
  assert.equal(due.cleanupJobs[0].$setOnInsert.reason, 'Retention');
});

test('retention fallback timestamps apply only when retentionDueAt is absent', async () => {
  const { service, retentionFilter } = createService();
  await service.runCleanupBatch({ now: new Date('2026-06-01T00:00:00.000Z') });
  const filter = retentionFilter();
  assert.deepEqual(filter.$or[0], { retentionDueAt: { $lte: new Date('2026-06-01T00:00:00.000Z') } });
  assert.deepEqual(filter.$or[1].retentionDueAt, { $exists: false });
  assert.equal(filter.$or[1].$or[0].uploadedAt.$lte.toISOString(), '2026-05-02T00:00:00.000Z');
  assert.deepEqual(filter.$or[1].$or[0].retentionSubmittedAt, { $exists: false });
});

test('submitted Pending documents do not use the unsubmitted-upload retention fallback', async () => {
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageState: 'Available',
    storageKey: 'private/key', status: 'Pending', uploadedAt: oldDate,
    retentionSubmittedAt: oldDate,
  };
  const context = createService({ document });

  await context.service.getOwnDocumentContent('user-id', 'doc-id');
  await context.service.getTutorDocumentContent(tutor._id, 'doc-id', 'admin-id');
  assert.equal(context.downloads(), 2);
});

test('retention enqueue failure leaves document available for a later batch', async () => {
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageKey: 'private/key',
    status: 'Pending', storageState: 'Available', uploadedAt: oldDate,
  };
  const context = createService({ retentionCandidates: [document], failCleanupEnqueue: true });
  await assert.rejects(context.service.runCleanupBatch({ now: new Date('2026-06-01T00:00:00.000Z') }), /queue unavailable/);
  assert.equal(context.documentUpdates.length, 0);
});

test('retention cleanup does not enqueue a document rescheduled after selection', async () => {
  const document = { _id: 'doc-id', storageKey: 'private/key' };
  const context = createService({ retentionCandidates: [document], deadlineChangedAfterSelection: true });
  const result = await context.service.runCleanupBatch();
  assert.equal(result.retentionQueued, 0);
  assert.deepEqual(context.cleanupJobs, []);
});

test('the worker defers a retention job with a future deadline and deletes when due', async () => {
  const job = { _id: 'job-id', reason: 'Retention', objectKey: 'private/key', attemptCount: 0 };
  const future = new Date(Date.now() + 86_400_000);
  const document = { _id: 'doc-id', tutorId: tutor._id, retentionDueAt: future };
  const deferred = createService({ document, claimedJob: job, workerMayDelete: false });
  await deferred.service.runCleanupBatch();
  assert.deepEqual(deferred.deletions, []);
  assert.equal(deferred.cleanupJobs[0].$set.status, 'Pending');
  assert.deepEqual(deferred.cleanupJobs[0].$set.nextAttemptAt, future);

  const due = createService({ document: { ...document, retentionDueAt: oldDate }, claimedJob: job });
  await due.service.runCleanupBatch();
  assert.deepEqual(due.deletions, [job.objectKey]);
  assert.ok(due.documentUpdates.some((update) => update.$set.storageState === 'Deleted'));
  assert.equal(due.cleanupJobs[0].$set.status, 'Completed');
});

test('cleanup finalization writes a minimal system audit in the same transaction', async () => {
  const job = { _id: 'job-id', reason: 'Retention', objectKey: 'private/key', attemptCount: 0 };
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageKey: job.objectKey,
    storageState: 'CleanupPending', status: 'Verified', decidedAt: oldDate,
  };
  const context = createService({ document, claimedJob: job });

  await context.service.runCleanupBatch();

  assert.equal(context.audit.length, 1);
  assert.equal(context.audit[0].actorType, 'System');
  assert.equal(context.audit[0].targetId, document._id);
  assert.equal(context.audit[0].tutorId, document.tutorId);
  assert.equal(context.audit[0].reason, job.reason);
  assert.equal('actorUserId' in context.audit[0], false);
  assert.equal(context.auditSession(), context.transactionSessions.at(-1));
  assert.equal(context.cleanupJobs.at(-1).$set.status, 'Completed');
});

test('cleanup audit failure rolls back document metadata and job completion', async () => {
  const job = { _id: 'job-id', reason: 'Removal', objectKey: 'private/key', attemptCount: 0 };
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageKey: job.objectKey,
    storageState: 'CleanupPending', status: 'Verified', decidedAt: oldDate,
  };
  const context = createService({ document, claimedJob: job, failCleanupAudit: true });

  await context.service.runCleanupBatch();

  assert.equal(context.audit.length, 0);
  assert.equal(context.documentUpdates.some((update) => update.$set.storageState === 'Deleted'), false);
  assert.equal(context.cleanupJobs.some((update) => update.$set.status === 'Completed'), false);
  assert.equal(context.cleanupJobs.at(-1).$set.lastErrorCode, 'CLEANUP_FINALIZATION_FAILED');
});

test('the cleanup worker reconciles a failed finalization with an audit in the same transaction', async () => {
  const job = {
    _id: 'job-id', reason: 'Removal', objectKey: 'private/key',
    status: 'NeedsReview', lastErrorCode: 'CLEANUP_FINALIZATION_FAILED',
  };
  const document = {
    _id: 'doc-id', tutorId: tutor._id, storageKey: job.objectKey,
    storageState: 'CleanupPending',
  };
  const context = createService({ document, claimedJob: job });

  await context.service.runCleanupBatch();

  assert.equal(context.deletions.length, 0);
  assert.equal(context.documentUpdates.at(-1).$set.storageState, 'Deleted');
  assert.equal(context.audit.length, 1);
  assert.equal(context.audit[0].targetId, document._id);
  assert.equal(context.audit[0].reason, job.reason);
  assert.equal(context.auditSession(), context.transactionSessions.at(-1));
  assert.equal(context.cleanupJobs.at(-1).$set.status, 'Completed');
  assert.equal(context.cleanupJobs.at(-1).$set.lastErrorCode, undefined);
});

test('the cleanup worker rechecks retention holds inside the deletion transaction', async () => {
  const job = { _id: 'job-id', reason: 'Retention', objectKey: 'private/key', attemptCount: 0 };
  const document = {
    _id: 'doc-id',
    tutorId: tutor._id,
    storageKey: job.objectKey,
    status: 'Pending',
    storageState: 'CleanupPending',
    uploadedAt: oldDate,
    retentionHoldRevision: 0,
  };
  const context = createService({
    document,
    claimedJob: job,
    authorityHoldResponses: [false, true],
  });

  await context.service.runCleanupBatch();

  assert.deepEqual(context.deletions, []);
  assert.equal(context.cleanupJobs[0].$set.status, 'Pending');
});

for (const method of ['scheduleDocumentRetention', 'scheduleTutorDocumentRetention']) {
  test(`${method} cancels queued retention and restores availability using the caller's session`, async () => {
    const session = {};
    const document = { _id: 'doc-id', storageKey: 'private/key' };
    const dueAt = new Date(Date.now() + 86_400_000);
    const calls = [];
    const schedule = async (filter, update, options) => {
      assert.deepEqual(filter.retentionDeletionStartedAt, { $exists: false });
      assert.equal(options.session, session);
      assert.equal(update.$set.retentionDueAt, dueAt);
      calls.push('deadline');
      return { matchedCount: 1 };
    };
    const service = createVerificationDocumentService({
      VerificationDocument: {
        updateOne: async (...args) => {
          if (args[1].$set.retentionDueAt) return schedule(...args);
          assert.deepEqual(args, [{ _id: document._id, retentionDeletionStartedAt: { $exists: false } }, { $set: { storageState: 'Available' } }, { session }]);
          calls.push('restore');
        },
        updateMany: schedule,
        find: () => ({
          ...query([document]),
          session(value) { assert.equal(value, session); return this; },
        }),
      },
      StorageCleanupJob: {
        updateOne: async (filter, update, options) => {
          assert.equal(filter.objectKey, document.storageKey);
          assert.equal(options.session, session);
          calls.push('postpone');
          return { modifiedCount: 1 };
        },
        deleteOne: async (filter, options) => {
          assert.equal(filter.objectKey, document.storageKey);
          assert.equal(filter.reason, 'Retention');
          assert.equal(options.session, session);
          calls.push('cancel');
          return { deletedCount: 1 };
        },
      },
    });
    await service[method]({ documentId: document._id, tutorId: tutor._id, dueAt, session });
    assert.deepEqual(calls, ['deadline', 'postpone', 'restore']);
  });
}

test('lawful hold placement conflicts after a deletion boundary is committed', async () => {
  const context = createService({ deletionStarted: true });

  await assert.rejects(context.service.placeLawfulRetentionHold({
    tutorId: tutor._id,
    authorityReference: 'order',
    reason: 'Preserve the documents.',
    actorUserId: 'admin-id',
  }), {
    code: 'RETENTION_DELETION_IN_PROGRESS',
    statusCode: 409,
  });

  assert.equal(context.createdHolds.length, 0);
  assert.equal(context.audit.length, 0);
});

test('failed hold audits roll back placement and release so both can be retried', async () => {
  let storedHold;
  let storedRevision = 0;
  const audit = [];
  let failAudit = true;
  const service = createVerificationDocumentService({
    withDatabaseTransaction: async (callback) => {
      const session = { hold: storedHold, revision: storedRevision };
      const result = await callback(session);
      storedHold = session.hold;
      storedRevision = session.revision;
      return result;
    },
    VerificationDocument: {
      exists: async () => false,
      updateMany: async (filter, update, options) => {
        assert.deepEqual(filter, { tutorId: tutor._id, storageState: { $ne: 'Deleted' } });
        assert.deepEqual(update, { $inc: { retentionHoldRevision: 1 } });
        assert.ok(options.session);
        const { session } = options;
        session.revision += update.$inc.retentionHoldRevision;
        return { matchedCount: 1, modifiedCount: 1 };
      },
    },
    DocumentRetentionHold: {
      create: async ([hold], { session }) => {
        session.hold = { ...hold, _id: 'hold-id' };
        return [session.hold];
      },
      findOneAndUpdate: (filter, update, { session }) => ({
        exec: async () => {
          if (session.hold?._id !== filter._id || session.hold.releasedAt) return null;
          session.hold = { ...session.hold, ...update.$set };
          return session.hold;
        },
      }),
    },
    AuditLog: {
      create: async ([entry], { session }) => {
        assert.equal(entry.targetId, session.hold.tutorId);
        if (failAudit) throw new Error('audit unavailable');
        audit.push(entry);
      },
    },
  });
  const placement = { tutorId: tutor._id, authorityReference: 'order', reason: 'reason', actorUserId: 'admin-id' };
  await assert.rejects(service.placeLawfulRetentionHold(placement), /audit unavailable/);
  assert.equal(storedHold, undefined);
  assert.equal(storedRevision, 0);
  failAudit = false;
  const hold = await service.placeLawfulRetentionHold(placement);
  assert.equal(storedRevision, 1);

  const release = { holdId: hold._id, actorUserId: 'admin-id' };
  failAudit = true;
  await assert.rejects(service.releaseLawfulRetentionHold(release), /audit unavailable/);
  assert.equal(storedHold.releasedAt, undefined);
  assert.equal(storedRevision, 1);
  failAudit = false;
  await service.releaseLawfulRetentionHold(release);
  assert.ok(storedHold.releasedAt instanceof Date);
  assert.equal(storedRevision, 2);
  assert.deepEqual(audit.map(({ action }) => action), [
    'DOCUMENT_RETENTION_HOLD_PLACED:LawfulAuthority',
    'DOCUMENT_RETENTION_HOLD_RELEASED:LawfulAuthority',
  ]);
});
