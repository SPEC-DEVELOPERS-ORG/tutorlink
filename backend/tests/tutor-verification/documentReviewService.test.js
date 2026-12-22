import assert from 'node:assert/strict';
import test from 'node:test';
import createVerificationDocumentService from '../../src/modules/tutor-verification/application/verificationDocumentService.js';

const tutorId = '65a000000000000000000001';
const oldDocumentId = '65a000000000000000000002';
const replacementDocumentId = '65a000000000000000000003';
const userId = '65a000000000000000000010';
const reviewId = '65a000000000000000000011';
const session = { id: 'mongo-session' };

function createQuery(executor, sessions) {
  return {
    sort() { return this; },
    select() { return this; },
    limit() { return this; },
    session(value) {
      sessions.push(value);
      return this;
    },
    lean() { return this; },
    exec() { return Promise.resolve(executor()); },
  };
}

function setup(seed = [], {
  cleanupSeed = [],
  activeUserHold = false,
  activeReviewHold = false,
} = {}) {
  const documents = seed.map((document) => ({ ...document }));
  const cleanupJobs = cleanupSeed.map((job) => ({ ...job }));
  const sessions = [];
  const findQueries = [];
  const reportQueries = [];
  const deletedObjects = [];
  const cleanupWrites = [];
  const VerificationDocument = {
    find(filter) {
      findQueries.push(filter);
      return createQuery(() => {
        const requestedIds = filter._id?.$in?.map(String);
        return documents.filter((document) =>
          String(document.tutorId) === String(filter.tutorId)
          && document.storageState === filter.storageState
          && (!requestedIds || requestedIds.includes(String(document._id))),
        );
      }, sessions);
    },
    findOne(filter) {
      return createQuery(() => documents.find((entry) => entry.storageKey === filter.storageKey) ?? null, sessions);
    },
    findOneAndUpdate(filter, update, options) {
      sessions.push(options.session);
      return createQuery(() => {
        const document = documents.find((entry) =>
          String(entry._id) === String(filter._id)
          && String(entry.tutorId) === String(filter.tutorId)
          && entry.storageState === filter.storageState,
        );
        if (!document) return null;
        Object.assign(document, update.$set);
        return document;
      }, sessions);
    },
    async updateOne(filter, update) {
      const document = documents.find((entry) =>
        (filter.storageKey ? entry.storageKey === filter.storageKey : String(entry._id) === String(filter._id)),
      );
      if (!document) return { modifiedCount: 0 };
      Object.assign(document, update.$set);
      return { modifiedCount: 1 };
    },
  };
  const StorageCleanupJob = {
    findOneAndUpdate(_filter, update) {
      return createQuery(() => {
        const job = cleanupJobs.find((entry) =>
          (entry.status === 'Pending' && entry.nextAttemptAt <= new Date())
          || (entry.status === 'Processing' && entry.claimExpiresAt <= new Date()),
        );
        if (!job) return null;
        Object.assign(job, update.$set);
        return job;
      }, sessions);
    },
    async updateOne(filter, update, options) {
      if (options?.session) sessions.push(options.session);
      cleanupWrites.push({ filter, update, options });
      const job = cleanupJobs.find((entry) =>
        filter.objectKey
          ? entry.objectKey === filter.objectKey
          : String(entry._id) === String(filter._id),
      );
      if (job) Object.assign(job, update.$set);
      else cleanupJobs.push({ ...(update.$setOnInsert ?? {}), ...(update.$set ?? {}), ...filter });
      return { modifiedCount: 1 };
    },
    async countDocuments(filter) {
      return cleanupJobs.filter((job) => job.status === filter.status).length;
    },
  };
  const TutorProfile = {
    findById(id) {
      return createQuery(() => String(id) === tutorId ? { _id: tutorId, userId } : null, sessions);
    },
  };
  const Review = {
    distinct(_field, filter) {
      return createQuery(() => String(filter.tutorId) === userId ? [reviewId] : [], sessions);
    },
  };
  const Report = {
    async exists(filter) {
      reportQueries.push(filter);
      return filter.targetType === 'user' ? activeUserHold : activeReviewHold;
    },
  };
  const storage = {
    async delete({ objectKey }) { deletedObjects.push(objectKey); },
  };
  const service = createVerificationDocumentService({
    TutorProfile,
    VerificationDocument,
    StorageCleanupJob,
    Report,
    Review,
    storage,
    maxUploadBytes: 10 * 1024 * 1024,
  });
  return {
    service,
    documents,
    cleanupJobs,
    sessions,
    findQueries,
    reportQueries,
    deletedObjects,
    cleanupWrites,
    setActiveUserHold(value) { activeUserHold = value; },
    setActiveReviewHold(value) { activeReviewHold = value; },
  };
}

function document(id, tutor = tutorId, overrides = {}) {
  return {
    _id: id,
    tutorId: tutor,
    documentType: 'AcademicTranscript',
    status: 'Pending',
    storageState: 'Available',
    storageKey: `tutors/${tutor}/${id}`,
    contentType: 'application/pdf',
    sizeBytes: 2048,
    uploadedAt: new Date('2026-01-02T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

test('getTutorDocuments returns only available, safe metadata and forwards the MongoDB session', async () => {
  const context = setup([
    document(oldDocumentId),
    document(replacementDocumentId, tutorId, { storageState: 'CleanupPending' }),
    document('65a000000000000000000004', '65a000000000000000000099'),
  ]);

  const result = await context.service.getTutorDocuments(tutorId, { session });

  assert.equal(result.length, 1);
  assert.equal(result[0].id, oldDocumentId);
  assert.equal(result[0].storageState, 'Available');
  assert.equal('storageKey' in result[0], false);
  assert.deepEqual(context.sessions, [session]);
});

test('validatePendingDocumentChanges rejects documents that are not available to the tutor', async () => {
  const context = setup([document(oldDocumentId, '65a000000000000000000099')]);

  await assert.rejects(
    context.service.validatePendingDocumentChanges(tutorId, [
      { operation: 'remove', documentId: oldDocumentId },
    ], { session }),
    { code: 'DOCUMENT_NOT_AVAILABLE', statusCode: 404 },
  );
  assert.deepEqual(context.sessions, [session]);
});

test('validatePendingDocumentChanges rejects malformed or repeated document references', async () => {
  const context = setup([document(oldDocumentId)]);

  await assert.rejects(
    context.service.validatePendingDocumentChanges(tutorId, [
      { operation: 'replace', documentId: oldDocumentId, replacementDocumentId: oldDocumentId.toUpperCase() },
    ]),
    { code: 'VALIDATION_FAILED' },
  );
  await assert.rejects(
    context.service.validatePendingDocumentChanges(tutorId, [
      { operation: 'add', documentId: oldDocumentId },
      { operation: 'remove', documentId: oldDocumentId.toUpperCase() },
    ]),
    { code: 'VALIDATION_FAILED' },
  );
  assert.equal(context.findQueries.length, 0);
});

test('canonicalizes uppercase document IDs before eligibility lookup and approval updates', async () => {
  const context = setup([
    document(oldDocumentId),
    document(replacementDocumentId),
  ]);
  const uppercaseOldId = oldDocumentId.toUpperCase();
  const uppercaseReplacementId = replacementDocumentId.toUpperCase();
  const changes = [{
    operation: 'replace',
    documentId: uppercaseOldId,
    replacementDocumentId: uppercaseReplacementId,
  }];

  await context.service.validatePendingDocumentChanges(tutorId, changes, { session });
  assert.deepEqual(context.findQueries[0]._id.$in, [oldDocumentId, replacementDocumentId]);

  await context.service.applyApprovedDocumentChanges(tutorId, changes, { session });
  assert.equal(context.documents.find((entry) => entry._id === oldDocumentId).storageState, 'CleanupPending');
  assert.equal(context.documents.find((entry) => entry._id === replacementDocumentId).storageState, 'Available');
  assert.equal(context.cleanupJobs.length, 1);
});

test('validatePendingDocumentChanges rejects rejected or correction-requested documents for add and replacement', async () => {
  const context = setup([
    document(oldDocumentId),
    document(replacementDocumentId, tutorId, { status: 'Rejected' }),
  ]);

  await assert.rejects(
    context.service.validatePendingDocumentChanges(tutorId, [
      { operation: 'add', documentId: replacementDocumentId },
    ]),
    { code: 'DOCUMENT_NOT_ELIGIBLE', statusCode: 409 },
  );
  await assert.rejects(
    context.service.validatePendingDocumentChanges(tutorId, [
      { operation: 'replace', documentId: oldDocumentId, replacementDocumentId },
    ]),
    { code: 'DOCUMENT_NOT_ELIGIBLE', statusCode: 409 },
  );
});

test('applyApprovedDocumentChanges retires replaced documents and queues delayed cleanup in the supplied session', async () => {
  const context = setup([
    document(oldDocumentId),
    document(replacementDocumentId),
  ]);

  await context.service.applyApprovedDocumentChanges(tutorId, [
    { operation: 'replace', documentId: oldDocumentId, replacementDocumentId },
  ], { session });

  assert.equal(context.documents.find((entry) => entry._id === oldDocumentId).storageState, 'CleanupPending');
  assert.equal(context.documents.find((entry) => entry._id === replacementDocumentId).storageState, 'Available');
  assert.equal(context.cleanupJobs.length, 1);
  assert.equal(context.cleanupWrites[0].update.$setOnInsert.reason, 'Replacement');
  assert.equal(context.cleanupWrites[0].options.session, session);
  assert.ok(context.cleanupWrites[0].update.$setOnInsert.nextAttemptAt.getTime() > Date.now());
  assert.ok(context.sessions.every((value) => value === session));
});

test('applyApprovedDocumentChanges leaves added documents in place and retires removed documents', async () => {
  const context = setup([
    document(oldDocumentId),
    document(replacementDocumentId),
  ]);

  await context.service.applyApprovedDocumentChanges(tutorId, [
    { operation: 'add', documentId: replacementDocumentId },
    { operation: 'remove', documentId: oldDocumentId },
  ], { session });

  assert.equal(context.documents.find((entry) => entry._id === replacementDocumentId).storageState, 'Available');
  assert.equal(context.documents.find((entry) => entry._id === oldDocumentId).storageState, 'CleanupPending');
  assert.equal(context.cleanupJobs.length, 1);
  assert.equal(context.cleanupWrites[0].update.$setOnInsert.reason, 'Removal');
});

test('applyApprovedDocumentChanges refuses to mutate document metadata without a transaction session', async () => {
  const context = setup([document(oldDocumentId)]);

  await assert.rejects(
    context.service.applyApprovedDocumentChanges(tutorId, [
      { operation: 'remove', documentId: oldDocumentId },
    ]),
    { code: 'TRANSACTION_REQUIRED', statusCode: 500 },
  );
  assert.equal(context.documents[0].storageState, 'Available');
  assert.equal(context.cleanupJobs.length, 0);
});

test('runCleanupBatch defers a due job while a level 2/3 review report holds the tutor documents', async () => {
  const objectKey = `tutors/${tutorId}/${oldDocumentId}`;
  const context = setup([
    document(oldDocumentId, tutorId, { storageState: 'CleanupPending' }),
  ], {
    cleanupSeed: [{
      _id: 'cleanup-1',
      objectKey,
      reason: 'Replacement',
      status: 'Pending',
      attemptCount: 0,
      nextAttemptAt: new Date(Date.now() - 1),
    }],
    activeReviewHold: true,
  });

  const result = await context.service.runCleanupBatch();

  assert.deepEqual(context.deletedObjects, []);
  assert.equal(context.cleanupJobs[0].status, 'Pending');
  assert.equal(context.cleanupJobs[0].lastErrorCode, 'RETENTION_HOLD_ACTIVE');
  assert.equal(context.cleanupJobs[0].claimToken, null);
  assert.ok(context.cleanupJobs[0].nextAttemptAt > new Date());
  assert.equal(result.deferred, 1);
  assert.equal(context.reportQueries[0].targetType, 'user');
  assert.equal(context.reportQueries[1].targetType, 'review');
  assert.deepEqual(context.reportQueries[1].targetId.$in, [reviewId]);

  context.setActiveReviewHold(false);
  context.cleanupJobs[0].nextAttemptAt = new Date(Date.now() - 1);
  const releasedResult = await context.service.runCleanupBatch();

  assert.deepEqual(context.deletedObjects, [objectKey]);
  assert.equal(context.documents[0].storageState, 'Deleted');
  assert.equal(context.cleanupJobs[0].status, 'Completed');
  assert.equal(releasedResult.deferred, 0);
});

test('runCleanupBatch rechecks a direct tutor report hold immediately before deleting the object', async () => {
  const objectKey = `tutors/${tutorId}/${oldDocumentId}`;
  const context = setup([
    document(oldDocumentId, tutorId, { storageState: 'CleanupPending' }),
  ], {
    cleanupSeed: [{
      _id: 'cleanup-2',
      objectKey,
      reason: 'Removal',
      status: 'Pending',
      attemptCount: 0,
      nextAttemptAt: new Date(Date.now() - 1),
    }],
    activeUserHold: true,
  });

  await context.service.runCleanupBatch();

  assert.deepEqual(context.deletedObjects, []);
  assert.equal(context.cleanupJobs[0].lastErrorCode, 'RETENTION_HOLD_ACTIVE');
  assert.equal(context.reportQueries[0].targetId, userId);
});
