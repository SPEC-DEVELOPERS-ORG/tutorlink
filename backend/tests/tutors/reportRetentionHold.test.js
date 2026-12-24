import assert from 'node:assert/strict';
import test from 'node:test';

import createVerificationDocumentService from '../../src/modules/tutor-verification/application/verificationDocumentService.js';

const targetUserId = '507f1f77bcf86cd799439011';
const reviewId = '507f1f77bcf86cd799439022';
const tutor = { _id: '507f1f77bcf86cd799439033', userId: targetUserId };
const session = { id: 'caller-session' };

function query(value, calls, label) {
  return {
    select(fields) { calls[`${label}Fields`] = fields; return this; },
    session(value) { calls[`${label}Session`] = value; return this; },
    lean() { return this; },
    async exec() { return value; },
  };
}

function setup({ documents = [], activeHold = false, review = { tutorId: targetUserId }, jobs = [], matchedCount } = {}) {
  const calls = { audits: [], updates: [], transactionCalls: 0, documentFilters: [] };
  let currentActiveHold = activeHold;
  const service = createVerificationDocumentService({
    TutorProfile: {
      findOne(filter) {
        calls.tutorLookup = filter;
        return query(filter.userId === targetUserId ? tutor : null, calls, 'tutorLookup');
      },
      findById(id) {
        calls.tutorById = id;
        return query(tutor, calls, 'tutorById');
      },
    },
    VerificationDocument: {
      find(filter) {
        calls.documentFilters.push(filter);
        return {
          select(fields) { calls.documentFields = fields; return this; },
          session(value) { calls.documentSession = value; return this; },
          lean() { return this; },
          async exec() { return documents; },
        };
      },
      async updateMany(filter, update, options) {
        calls.updates.push({ filter, update, options });
        return { matchedCount: matchedCount ?? documents.filter((doc) => doc.storageState !== 'Deleted'
          && !doc.retentionDeletionStartedAt).length };
      },
    },
    StorageCleanupJob: {
      find(filter) {
        calls.jobFilter = filter;
        return {
          select(fields) { calls.jobFields = fields; return this; },
          session(value) { calls.jobSession = value; return this; },
          lean() { return this; },
          async exec() { return jobs; },
        };
      },
    },
    DocumentRetentionHold: { async exists() { return false; } },
    Report: { async exists() { return currentActiveHold; } },
    Review: {
      findById(id) {
        calls.reviewLookup = id;
        return query(review, calls, 'reviewLookup');
      },
      distinct(_field, filter) {
        calls.reviewIdsFilter = filter;
        return query([], calls, 'reviewIds');
      },
    },
    AuditLog: {
      async create(entries, options) {
        calls.audits.push({ entries, options });
      },
    },
    withDatabaseTransaction: async () => {
      calls.transactionCalls += 1;
      throw new Error('A report hold operation must not open a transaction.');
    },
  });
  return { calls, service, setActiveHold(value) { currentActiveHold = value; } };
}

test('places a report hold by fencing all non-deleted documents in the supplied session', async () => {
  const documents = [
    { _id: 'doc-1', storageState: 'Available' },
    { _id: 'doc-2', storageState: 'CleanupPending' },
    { _id: 'doc-3', storageState: 'Deleted' },
  ];
  const { calls, service } = setup({ documents });

  const result = await service.placeReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  });

  assert.deepEqual(result, {
    outcome: 'Held',
    tutorId: tutor._id,
    fencedDocumentIds: ['doc-1', 'doc-2'],
  });
  assert.deepEqual(calls.updates[0].filter, {
    tutorId: tutor._id,
    storageState: { $ne: 'Deleted' },
    retentionDeletionStartedAt: { $exists: false },
  });
  assert.deepEqual(calls.updates[0].update, { $inc: { retentionHoldRevision: 1 } });
  assert.equal(calls.updates[0].options.session, session);
  assert.equal(calls.documentSession, session);
  assert.equal(calls.audits[0].options.session, session);
  assert.equal(calls.audits[0].entries[0].targetType, 'TutorProfile');
  assert.equal(calls.transactionCalls, 0);
});

test('maps review targets to the tutor without writing Report records', async () => {
  const { calls, service } = setup({ documents: [{ _id: 'doc-1', storageState: 'Available' }] });

  const result = await service.placeReportRetentionHold({
    targetType: 'review', targetId: reviewId, session,
  });

  assert.equal(calls.reviewLookup, reviewId);
  assert.deepEqual(calls.tutorLookup, { userId: targetUserId });
  assert.equal(result.tutorId, tutor._id);
});

test('an existing hold makes duplicate placement a no-op', async () => {
  const { calls, service } = setup({
    documents: [{ _id: 'doc-1', storageState: 'Available' }],
    activeHold: true,
  });

  const result = await service.placeReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  });

  assert.equal(result.outcome, 'AlreadyHeld');
  assert.deepEqual(result.fencedDocumentIds, ['doc-1']);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.audits.length, 0);
});

test('normal placement rejects a document already across the deletion boundary', async () => {
  const { calls, service } = setup({
    documents: [
      { _id: 'doc-1', storageState: 'Available' },
      { _id: 'doc-2', storageState: 'CleanupPending', retentionDeletionStartedAt: new Date() },
    ],
  });

  await assert.rejects(service.placeReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  }), { code: 'RETENTION_DELETION_IN_PROGRESS', statusCode: 409 });
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.audits.length, 0);
  assert.equal(calls.transactionCalls, 0);
});

test('normal placement is a no-op when the target has no tutor documents', async () => {
  const { calls, service } = setup();

  const result = await service.placeReportRetentionHold({
    targetType: 'user', targetId: '507f1f77bcf86cd799439099', session,
  });

  assert.deepEqual(result, { outcome: 'NoDocuments', tutorId: null, fencedDocumentIds: [] });
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.audits.length, 0);
});

test('recovery refuses to accept a hold while a cleanup worker still has deletion authority', async () => {
  const documents = [
    { _id: 'doc-1', storageState: 'Available' },
    {
      _id: 'doc-2', storageState: 'CleanupPending', storageKey: 'private/object-key',
      retentionDeletionStartedAt: new Date(),
    },
    { _id: 'doc-3', storageState: 'Deleted' },
  ];
  const jobs = [{
    objectKey: 'private/object-key',
    status: 'Processing',
  }];
  const { calls, service } = setup({ documents, jobs });

  await assert.rejects(service.recoverReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  }), { code: 'RETENTION_DELETION_IN_PROGRESS', statusCode: 409 });
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.jobSession, session);
  assert.equal(calls.transactionCalls, 0);
});

test('recovery accepts a terminal cleanup exception and marks it for administrator follow-up', async () => {
  const documents = [
    { _id: 'doc-1', storageState: 'Available' },
    { _id: 'doc-2', storageState: 'CleanupPending', storageKey: 'private/object-key', retentionDeletionStartedAt: new Date() },
    { _id: 'doc-3', storageState: 'Deleted' },
  ];
  const jobs = [{
    objectKey: 'private/object-key', status: 'NeedsReview', lastErrorCode: 'CLEANUP_FINALIZATION_FAILED',
  }];
  const { calls, service } = setup({ documents, jobs });
  const result = await service.recoverReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  });
  assert.equal(result.outcome, 'Partial');
  assert.deepEqual(result.fencedDocumentIds, ['doc-1']);
  assert.deepEqual(result.crossedDeletionBoundaryDocuments.map((document) => document.cleanupOutcome), [
    'StorageDeletedMetadataPending', 'Deleted',
  ]);
  assert.equal(calls.updates[0].options.session, session);
  assert.equal(calls.jobSession, session);
});

test('recovery identifies historical deletion without marking it as actionable work', async () => {
  const { calls, service } = setup({
    documents: [{ _id: 'doc-3', storageState: 'Deleted', retentionDeletionStartedAt: new Date() }],
  });
  const result = await service.recoverReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  });
  assert.equal(result.outcome, 'Partial');
  assert.deepEqual(result.crossedDeletionBoundaryDocuments, [{
    documentId: 'doc-3', storageState: 'Deleted', cleanupJobStatus: 'NotAvailable', cleanupOutcome: 'Deleted',
  }]);
  assert.equal(calls.updates.length, 0);
});

test('normal placement rejects a deleted document that crossed the deletion boundary', async () => {
  const { calls, service } = setup({
    documents: [{
      _id: 'doc-3',
      storageState: 'Deleted',
      retentionDeletionStartedAt: new Date(),
    }],
  });

  await assert.rejects(service.placeReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  }), { code: 'RETENTION_DELETION_IN_PROGRESS', statusCode: 409 });
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.audits.length, 0);
});

test('recovery retry keeps an active hold fenced without duplicating audits', async () => {
  const { calls, service, setActiveHold } = setup({
    documents: [{ _id: 'doc-1', storageState: 'Available' }],
  });

  const first = await service.recoverReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  });
  setActiveHold(true);
  const retry = await service.recoverReportRetentionHold({
    targetType: 'user', targetId: targetUserId, session,
  });

  assert.deepEqual(first.fencedDocumentIds, ['doc-1']);
  assert.equal(first.outcome, 'Recovered');
  assert.deepEqual(retry.fencedDocumentIds, ['doc-1']);
  assert.equal(retry.outcome, 'AlreadyHeld');
  assert.equal(calls.updates.length, 2);
  assert.equal(calls.audits.length, 1);
});

test('both operations require the caller session', async () => {
  const { service } = setup();
  for (const operation of [
    service.placeReportRetentionHold,
    service.recoverReportRetentionHold,
  ]) {
    await assert.rejects(operation({ targetType: 'user', targetId: targetUserId }), TypeError);
  }
});

test('hold placement and recovery reject when a document can no longer be fenced', async (context) => {
  for (const [operation, code] of [
    ['placeReportRetentionHold', 'REPORT_RETENTION_HOLD_CONFLICT'],
    ['recoverReportRetentionHold', 'REPORT_RETENTION_RECOVERY_CONFLICT'],
  ]) {
    await context.test(operation, async () => {
      const { service, calls } = setup({
        documents: [
          { _id: 'doc-1', storageState: 'Available' },
          { _id: 'doc-2', storageState: 'CleanupPending' },
        ],
        matchedCount: 1,
      });

      await assert.rejects(service[operation]({
        targetType: 'user', targetId: targetUserId, session,
      }), { code, statusCode: 409 });
      assert.equal(calls.updates.length, 1);
      assert.equal(calls.updates[0].options.session, session);
      assert.deepEqual(calls.audits, []);
    });
  }
});
