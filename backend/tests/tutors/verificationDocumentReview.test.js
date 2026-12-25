import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import createVerificationDocumentService from '../../src/modules/tutor-verification/application/verificationDocumentService.js';

const tutorId = new mongoose.Types.ObjectId();
const userId = new mongoose.Types.ObjectId();
const adminId = new mongoose.Types.ObjectId();
const documentId = new mongoose.Types.ObjectId();
const otherDocumentId = new mongoose.Types.ObjectId();

function query(value) {
  return {
    select() { return this; },
    session() { return this; },
    lean() { return this; },
    exec: async () => value,
  };
}

function setup({ reportHold = false } = {}) {
  const profile = {
    _id: tutorId,
    userId,
    category: 'CurrentUniversityStudent',
    credentialStatus: 'Pending',
  };
  const docs = [
    { _id: documentId, tutorId, documentType: 'StudentEnrollmentProof', status: 'Pending', storageState: 'Available', retentionSubmittedAt: new Date() },
    { _id: otherDocumentId, tutorId, documentType: 'AcademicTranscript', status: 'Verified', storageState: 'Available', retentionSubmittedAt: new Date() },
  ];
  const audit = [];
  const notifications = [];
  const service = createVerificationDocumentService({
    TutorProfile: {
      findById: () => query(profile),
      async updateOne(filter, update) {
        if (filter.credentialStatus !== profile.credentialStatus || filter.__v !== (profile.__v ?? null)) return { matchedCount: 0 };
        profile.credentialStatus = update.$set.credentialStatus;
        profile.__v = (profile.__v ?? 0) + update.$inc.__v;
        return { matchedCount: 1 };
      },
    },
    VerificationDocument: {
      findOne: () => query(docs[0]),
      async updateOne(filter, update) {
        if (docs[0].status !== filter.status) return { matchedCount: 0 };
        Object.assign(docs[0], update.$set);
        return { matchedCount: 1 };
      },
      find: () => query(docs),
    },
    AuditLog: { create: async (records, options) => audit.push({ records, options }) },
    Report: { exists: async () => reportHold },
    notifications: { createBestEffort: async (notification) => notifications.push(notification) },
    withDatabaseTransaction: async (work) => work({ id: 'decision-session' }),
  });
  return { service, profile, docs, audit, notifications };
}

test('administrator document decision updates aggregate credential status and notifies the tutor', async () => {
  const context = setup();
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  });
  assert.deepEqual(result, {
    documentId: String(documentId),
    documentStatus: 'Verified',
    credentialStatus: 'Verified',
  });
  assert.equal(context.profile.credentialStatus, 'Verified');
  assert.equal(context.docs[0].reviewedBy, String(adminId));
  assert.equal(context.audit.length, 1);
  assert.equal(context.audit[0].options.session.id, 'decision-session');
  assert.equal(context.notifications[0].eventType, 'CredentialVerificationResult');
  assert.equal(context.notifications[0].userId, userId);
  assert.equal(context.notifications[0].relatedResourceType, 'tutorProfile');
});

test('a rejected required document makes the aggregate credential status Rejected', async () => {
  const context = setup();
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Rejected',
  });
  assert.equal(result.credentialStatus, 'Rejected');
  assert.equal(context.profile.credentialStatus, 'Rejected');
});

test('expired unheld rejected documents are excluded from the credential aggregate', async () => {
  const context = setup();
  context.docs[1].status = 'Rejected';
  context.docs[1].retentionDueAt = new Date('2020-01-01T00:00:00.000Z');

  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  });

  assert.equal(result.credentialStatus, 'Verified');
  assert.equal(context.profile.credentialStatus, 'Verified');
});

test('a same-status document decision audits and notifies an aggregate credential restoration', async () => {
  const context = setup();
  context.profile.credentialStatus = 'Pending';
  context.docs[0].status = 'Verified';

  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  });

  assert.equal(result.documentStatus, 'Verified');
  assert.equal(result.credentialStatus, 'Verified');
  assert.equal(context.profile.credentialStatus, 'Verified');
  assert.equal(context.audit.length, 1);
  assert.equal(context.notifications.length, 1);
});

test('an administrator change request becomes the aggregate credential status', async () => {
  const context = setup();
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'ChangesRequested',
  });
  assert.equal(result.documentStatus, 'ChangesRequested');
  assert.equal(result.credentialStatus, 'ChangesRequested');
  assert.equal(context.profile.credentialStatus, 'ChangesRequested');
  assert.equal(context.notifications.length, 1);
});

test('expired documents cannot receive a new decision without an active retention hold', async () => {
  const context = setup();
  context.docs[0].retentionDueAt = new Date('2020-01-01T00:00:00.000Z');
  await assert.rejects(context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  }), { code: 'DOCUMENT_NOT_ELIGIBLE', statusCode: 409 });
  assert.equal(context.docs[0].status, 'Pending');
  assert.equal(context.notifications.length, 0);
});

test('a held expired document can be decided without extending its retention deadline', async () => {
  const context = setup({ reportHold: true });
  const expiredAt = new Date('2020-01-01T00:00:00.000Z');
  context.docs[0].retentionDueAt = expiredAt;
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Rejected',
  });
  assert.equal(result.documentStatus, 'Rejected');
  assert.equal(context.docs[0].retentionDueAt, expiredAt);
});

test('a held legacy document keeps its deadline derived from the prior decision date', async () => {
  const context = setup({ reportHold: true });
  const priorDecision = new Date('2020-01-01T00:00:00.000Z');
  context.docs[0].status = 'Verified';
  context.docs[0].decidedAt = priorDecision;
  const priorDeadline = new Date(priorDecision.getTime() + 30 * 24 * 60 * 60 * 1000);
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'ChangesRequested',
  });
  assert.equal(result.documentStatus, 'ChangesRequested');
  assert.equal(context.docs[0].retentionDueAt.getTime(), priorDeadline.getTime());
});

test('a repeated document outcome still serializes the aggregate credential-status write', async () => {
  const context = setup();
  context.docs[0].status = 'Verified';
  context.docs[1].status = 'Pending';
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  });
  assert.equal(result.credentialStatus, 'Pending');
  assert.equal(context.profile.credentialStatus, 'Pending');
  assert.equal(context.profile.__v, 1);
  assert.equal(context.audit.length, 0);
  assert.equal(context.notifications.length, 0);
});

test('repeating a document outcome is idempotent and does not enqueue another notification', async () => {
  const context = setup();
  context.profile.credentialStatus = 'Verified';
  context.docs[0].status = 'Verified';
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  });
  assert.equal(result.documentStatus, 'Verified');
  assert.equal(context.audit.length, 0);
  assert.equal(context.notifications.length, 0);
});
