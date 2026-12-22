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
} = {}) {
  const audit = [];
  const cleanupJobs = [];
  const documentUpdates = [];
  let retentionFilter;
  let downloads = 0;
  const service = createVerificationDocumentService({
    TutorProfile: {
      findOne: () => query(tutor),
      findById: () => query(tutor),
    },
    VerificationDocument: {
      findOne: () => query(document),
      findById: () => query(document),
      updateOne: async (filter, update) => { documentUpdates.push(update); return { modifiedCount: 1 }; },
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
      findOneAndUpdate: () => ({ exec: async () => null }),
      countDocuments: async () => 0,
    },
    DocumentRetentionHold: { exists: async () => authorityHold },
    Report: { exists: async () => reportHold },
    AuditLog: { create: async (entry) => { audit.push(entry); } },
    withDatabaseTransaction: async (callback) => callback({}),
    storage: {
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
