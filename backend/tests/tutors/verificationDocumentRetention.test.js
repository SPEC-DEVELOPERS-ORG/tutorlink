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
} = {}) {
  const audit = [];
  const cleanupJobs = [];
  const documentUpdates = [];
  let retentionFilter;
  let downloads = 0;
  const deletions = [];
  let jobToClaim = claimedJob;
  const service = createVerificationDocumentService({
    TutorProfile: {
      findOne: () => query(tutor),
      findById: () => query(tutor),
    },
    VerificationDocument: {
      findOne: () => query(document),
      findById: () => query(document),
      updateOne: async (filter, update) => {
        if (deadlineChangedAfterSelection && filter.$or && filter.storageState === 'Available') {
          return { modifiedCount: 0 };
        }
        if (update.$min) {
          assert.ok(filter.$or, 'deletion must atomically check the deadline');
          return { matchedCount: workerMayDelete ? 1 : 0 };
        }
        documentUpdates.push(update);
        return { modifiedCount: 1 };
      },
      updateMany: async () => ({ modifiedCount: 1 }),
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
    },
    StorageCleanupJob: {
      updateOne: async (filter, update) => {
        if (failCleanupEnqueue && update.$setOnInsert?.reason === 'Retention') throw new Error('queue unavailable');
        cleanupJobs.push(update);
        return { modifiedCount: 1 };
      },
      findOneAndUpdate: () => ({ exec: async () => {
        const job = jobToClaim;
        jobToClaim = null;
        return job;
      } }),
      exists: () => ({ session: async () => true }),
      countDocuments: async () => 0,
    },
    DocumentRetentionHold: { exists: async () => authorityHold },
    Report: { exists: async () => reportHold },
    AuditLog: { create: async (entry) => { audit.push(entry); } },
    withDatabaseTransaction: async (callback) => {
      const previousUpdates = documentUpdates.length;
      try {
        return await callback({});
      } catch (error) {
        documentUpdates.length = previousUpdates;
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
    cleanupJobs,
    documentUpdates,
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
  assert.equal(due.documentUpdates[0].$set.storageState, 'Deleted');
  assert.equal(due.cleanupJobs[0].$set.status, 'Completed');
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
          assert.deepEqual(args, [{ _id: document._id }, { $set: { storageState: 'Available' } }, { session }]);
          calls.push('restore');
        },
        updateMany: schedule,
        find: () => ({
          ...query([document]),
          session(value) { assert.equal(value, session); return this; },
        }),
      },
      StorageCleanupJob: {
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
    assert.deepEqual(calls, ['deadline', 'cancel', 'restore']);
  });
}

test('failed hold audits roll back placement and release so both can be retried', async () => {
  let storedHold;
  const audit = [];
  let failAudit = true;
  const service = createVerificationDocumentService({
    withDatabaseTransaction: async (callback) => {
      const session = { hold: storedHold };
      const result = await callback(session);
      storedHold = session.hold;
      return result;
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
  failAudit = false;
  const hold = await service.placeLawfulRetentionHold(placement);

  const release = { holdId: hold._id, actorUserId: 'admin-id' };
  failAudit = true;
  await assert.rejects(service.releaseLawfulRetentionHold(release), /audit unavailable/);
  assert.equal(storedHold.releasedAt, undefined);
  failAudit = false;
  await service.releaseLawfulRetentionHold(release);
  assert.ok(storedHold.releasedAt instanceof Date);
  assert.deepEqual(audit.map(({ action }) => action), [
    'DOCUMENT_RETENTION_HOLD_PLACED:LawfulAuthority',
    'DOCUMENT_RETENTION_HOLD_RELEASED:LawfulAuthority',
  ]);
});
