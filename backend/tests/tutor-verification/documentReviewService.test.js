import assert from 'node:assert/strict';
import test from 'node:test';
import createVerificationDocumentService from '../../src/modules/tutor-verification/application/verificationDocumentService.js';

const tutorId = '65a000000000000000000001';
const oldDocumentId = '65a000000000000000000002';
const replacementDocumentId = '65a000000000000000000003';
const session = { id: 'mongo-session' };

function createQuery(executor, sessions) {
  return {
    sort() { return this; },
    select() { return this; },
    session(value) {
      sessions.push(value);
      return this;
    },
    lean() { return this; },
    exec() { return Promise.resolve(executor()); },
  };
}

function setup(seed = []) {
  const documents = seed.map((document) => ({ ...document }));
  const cleanupJobs = [];
  const sessions = [];
  const findQueries = [];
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
  };
  const StorageCleanupJob = {
    async updateOne(filter, update, options) {
      sessions.push(options.session);
      cleanupJobs.push({ filter, update, options });
    },
  };
  const service = createVerificationDocumentService({
    TutorProfile: {},
    VerificationDocument,
    StorageCleanupJob,
    storage: {},
    maxUploadBytes: 10 * 1024 * 1024,
  });
  return { service, documents, cleanupJobs, sessions, findQueries };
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
      { operation: 'replace', documentId: oldDocumentId, replacementDocumentId: oldDocumentId },
    ]),
    { code: 'VALIDATION_FAILED' },
  );
  await assert.rejects(
    context.service.validatePendingDocumentChanges(tutorId, [
      { operation: 'add', documentId: oldDocumentId },
      { operation: 'remove', documentId: oldDocumentId },
    ]),
    { code: 'VALIDATION_FAILED' },
  );
  assert.equal(context.findQueries.length, 0);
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
  assert.equal(context.cleanupJobs[0].update.$setOnInsert.reason, 'Replacement');
  assert.equal(context.cleanupJobs[0].options.session, session);
  assert.ok(context.cleanupJobs[0].update.$setOnInsert.nextAttemptAt.getTime() > Date.now());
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
  assert.equal(context.cleanupJobs[0].update.$setOnInsert.reason, 'Removal');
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
