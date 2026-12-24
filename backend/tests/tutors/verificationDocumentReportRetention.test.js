import assert from 'node:assert/strict';
import test from 'node:test';
import createVerificationDocumentService from '../../src/modules/tutor-verification/application/verificationDocumentService.js';

const userId = '65a000000000000000000001';
const reviewId = '65a000000000000000000002';
const tutorId = '65a000000000000000000003';
const documentId = '65a000000000000000000004';
const session = { id: 'caller-session' };

function query(value, observedSessions = []) {
  return {
    select() { return this; },
    session(value) { observedSessions.push(value); return this; },
    lean() { return this; },
    exec: async () => value,
  };
}

function createService({ documents = [], review = { tutorId: userId }, cleanupJobs = [] } = {}) {
  const writes = [];
  const observedSessions = [];
  let transactionCalls = 0;
  const service = createVerificationDocumentService({
    TutorProfile: {
      findById: () => query({ userId }, observedSessions),
      findOne: (filter) => {
        assert.deepEqual(filter, { userId });
        return query({ _id: tutorId }, observedSessions);
      },
    },
    Review: {
      findById: (id) => {
        assert.equal(id, reviewId);
        return query(review, observedSessions);
      },
      distinct: () => query([], observedSessions),
    },
    VerificationDocument: {
      find: (filter) => {
        assert.deepEqual(filter, { tutorId });
        return query(documents, observedSessions);
      },
      updateMany: async (...args) => {
        writes.push(args);
        const count = documents.filter((document) =>
          String(document.tutorId ?? tutorId) === String(args[0].tutorId) &&
          document.storageState !== 'Deleted' && !document.retentionDeletionStartedAt).length;
        return { matchedCount: count, modifiedCount: count };
      },
    },
    StorageCleanupJob: {
      find: (filter) => {
        assert.deepEqual(filter, {
          objectKey: { $in: documents.filter((doc) => doc.retentionDeletionStartedAt).map((doc) => doc.storageKey) },
        });
        return query(cleanupJobs, observedSessions);
      },
    },
    AuditLog: { create: async () => {} },
    withDatabaseTransaction: async (callback) => {
      transactionCalls += 1;
      return callback({ id: 'internal-session' });
    },
    storage: {},
    maxUploadBytes: 10_485_760,
  });
  return { service, writes, observedSessions, transactionCalls: () => transactionCalls };
}

test('places a report hold on a review tutor documents in the supplied session', async () => {
  const context = createService({ documents: [
    { _id: documentId, storageState: 'Available', storageKey: 'private/object' },
  ] });

  const result = await context.service.placeReportRetentionHold({
    targetType: 'review', targetId: reviewId, session,
  });

  assert.deepEqual(result, {
    outcome: 'Held', tutorId, fencedDocumentIds: [documentId],
  });
  assert.deepEqual(context.writes, [[
    {
      tutorId,
      storageState: { $ne: 'Deleted' },
      retentionDeletionStartedAt: { $exists: false },
    },
    { $inc: { retentionHoldRevision: 1 } },
    { session },
  ]]);
  assert.ok(context.observedSessions.every((value) => value === session));
  assert.equal(context.transactionCalls(), 0);
  assert.equal(JSON.stringify(result).includes('private/object'), false);
});

test('report hold rejects after any related document crossed the deletion boundary', async () => {
  const context = createService({ documents: [
    {
      _id: documentId,
      storageState: 'CleanupPending',
      storageKey: 'private/object',
      retentionDeletionStartedAt: new Date(),
    },
  ] });

  await assert.rejects(context.service.placeReportRetentionHold({
    targetType: 'user', targetId: userId, session,
  }), { code: 'RETENTION_DELETION_IN_PROGRESS', statusCode: 409 });
  assert.deepEqual(context.writes, []);
  assert.equal(context.transactionCalls(), 0);
});

test('report hold is a no-op when the target has no verification documents', async () => {
  const context = createService();

  const result = await context.service.placeReportRetentionHold({
    targetType: 'user', targetId: userId, session,
  });

  assert.deepEqual(result, { outcome: 'NoDocuments', tutorId, fencedDocumentIds: [] });
  assert.deepEqual(context.writes, []);
  assert.equal(context.transactionCalls(), 0);
});

test('report hold operations require a caller session and validate their target', async () => {
  const context = createService();

  await assert.rejects(context.service.placeReportRetentionHold({ targetType: 'user', targetId: userId }), TypeError);
  await assert.rejects(context.service.recoverReportRetentionHold({ targetType: 'account', targetId: userId, session }), {
    code: 'VALIDATION_FAILED', statusCode: 400,
  });
  assert.equal(context.transactionCalls(), 0);
});

test('recovery fences remaining documents and returns safe cleanup outcomes for crossed documents', async () => {
  const crossedId = '65a000000000000000000005';
  const availableId = '65a000000000000000000006';
  const context = createService({
    documents: [
      {
        _id: crossedId,
        storageState: 'CleanupPending',
        storageKey: 'private/started-object',
        retentionDeletionStartedAt: new Date(),
      },
      { _id: availableId, storageState: 'Available', storageKey: 'private/available-object' },
    ],
    cleanupJobs: [{ objectKey: 'private/started-object', status: 'NeedsReview', lastErrorCode: 'CLEANUP_FINALIZATION_FAILED' }],
  });

  const result = await context.service.recoverReportRetentionHold({
    targetType: 'review', targetId: reviewId, session,
  });

  assert.deepEqual(result, {
    outcome: 'Partial',
    tutorId,
    fencedDocumentIds: [availableId],
    crossedDeletionBoundaryDocuments: [{
      documentId: crossedId,
      storageState: 'CleanupPending',
      cleanupJobStatus: 'NeedsReview',
      cleanupOutcome: 'StorageDeletedMetadataPending',
    }],
  });
  assert.deepEqual(context.writes, [[
    {
      tutorId,
      storageState: { $ne: 'Deleted' },
      retentionDeletionStartedAt: { $exists: false },
    },
    { $inc: { retentionHoldRevision: 1 } },
    { session },
  ]]);
  assert.equal(JSON.stringify(result).includes('private/'), false);
  assert.equal(context.transactionCalls(), 0);
});

test('recovery with no related documents returns an empty result', async () => {
  const context = createService();

  const result = await context.service.recoverReportRetentionHold({
    targetType: 'user', targetId: userId, session,
  });

  assert.deepEqual(result, {
    outcome: 'NoDocuments',
    tutorId,
    fencedDocumentIds: [],
    crossedDeletionBoundaryDocuments: [],
  });
});
