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

function setup({ reportHold = false, failNotification = false, expireBeforeAggregate = false } = {}) {
  const profile = {
    _id: tutorId,
    userId,
    category: 'CurrentUniversityStudent',
    credentialStatus: 'Pending',
    __v: 0,
  };
  const docs = [
    { _id: documentId, tutorId, documentType: 'StudentEnrollmentProof', status: 'Pending', storageState: 'Available', retentionSubmittedAt: new Date() },
    { _id: otherDocumentId, tutorId, documentType: 'AcademicTranscript', status: 'Verified', storageState: 'Available', retentionSubmittedAt: new Date() },
  ];
  const audit = [];
  const notifications = [];
  let shouldFailNotification = failNotification;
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
      findOne: (filter) => query(docs.find((item) =>
        String(item._id) === String(filter._id)
        && (!filter.submittedRevisionId || String(item.submittedRevisionId) === String(filter.submittedRevisionId))) ?? null),
      async updateOne(filter, update) {
        const document = docs.find((entry) => String(entry._id) === String(filter._id));
        if (!document || (filter.status !== undefined && document.status !== filter.status)) return { matchedCount: 0 };
        Object.assign(document, update.$set ?? {});
        for (const event of update.$push?.notificationEvents ? [update.$push.notificationEvents] : []) {
          document.notificationEvents ??= [];
          document.notificationEvents.push(event);
        }
        if (update.$set?.['notificationEvents.$.deliveredAt']) {
          const event = document.notificationEvents.find((item) => item.deduplicationKey === filter.notificationEvents.$elemMatch.deduplicationKey);
          if (event) event.deliveredAt = update.$set['notificationEvents.$.deliveredAt'];
        }
        return { matchedCount: 1 };
      },
      find: (filter) => {
        if (expireBeforeAggregate && filter.documentType) {
          docs[0].retentionDueAt = new Date(Date.now() - 1);
        }
        return query(docs.filter((item) =>
          !filter.submittedRevisionId || String(item.submittedRevisionId) === String(filter.submittedRevisionId)));
      },
    },
    AuditLog: { create: async (records, options) => audit.push({ records, options }) },
    Report: { exists: async () => reportHold },
    notifications: {
      create: async (notification) => {
        if (shouldFailNotification) throw new Error('notification unavailable');
        notifications.push(notification);
      },
    },
    withDatabaseTransaction: async (work) => work({ id: 'decision-session' }),
  });
  return { service, profile, docs, audit, notifications, setNotificationFailure(value) { shouldFailNotification = value; } };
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

test('a credential decision from an earlier submission conflicts with the active revision', async () => {
  const context = setup();
  const activeRevisionId = new mongoose.Types.ObjectId();
  context.profile.credentialRevisionId = activeRevisionId;
  context.docs[0].submittedRevisionId = activeRevisionId;

  await assert.rejects(context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
    credentialRevisionId: new mongoose.Types.ObjectId().toString(),
  }), { code: 'STALE_CREDENTIAL_REVISION', statusCode: 409 });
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

test('credential verification stays pending while another submitted document is pending', async () => {
  const context = setup();
  context.docs[1].status = 'Pending';
  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  });

  assert.equal(result.documentStatus, 'Verified');
  assert.equal(result.credentialStatus, 'Pending');
  assert.equal(context.profile.credentialStatus, 'Pending');
  assert.equal(context.notifications.length, 1);
});

test('invalid credential decisions do not change the document or profile', async () => {
  const context = setup();
  for (const status of ['Pending', 'verified', '', null]) {
    await assert.rejects(context.service.decideDocumentVerification({
      tutorId: String(tutorId),
      documentId: String(documentId),
      actorUserId: String(adminId),
      status,
    }), { code: 'VALIDATION_FAILED', statusCode: 400 });
  }
  assert.equal(context.docs[0].status, 'Pending');
  assert.equal(context.profile.credentialStatus, 'Pending');
  assert.equal(context.audit.length, 0);
  assert.equal(context.notifications.length, 0);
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

test('a renewed rejected document remains eligible if its old deadline expires during aggregation', async () => {
  const context = setup({ expireBeforeAggregate: true });
  context.docs[0].retentionDueAt = new Date(Date.now() + 60_000);

  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Rejected',
  });

  assert.equal(result.credentialStatus, 'Rejected');
  assert.equal(context.profile.credentialStatus, 'Rejected');
  assert.ok(context.docs[0].retentionDueAt > new Date());
});

test('credential aggregate ignores evidence submitted for an older credential revision', async () => {
  const context = setup();
  const currentRevisionId = new mongoose.Types.ObjectId();
  context.profile.credentialRevisionId = currentRevisionId;
  context.docs[0].status = 'Verified';
  context.docs[0].submittedRevisionId = currentRevisionId;
  context.docs[1].status = 'Rejected';
  context.docs[1].submittedRevisionId = new mongoose.Types.ObjectId();

  const result = await context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
    credentialRevisionId: String(currentRevisionId),
  });

  assert.equal(result.credentialStatus, 'Verified');
  assert.equal(context.profile.credentialStatus, 'Verified');
  await assert.rejects(context.service.decideDocumentVerification({
    tutorId: String(tutorId),
    documentId: String(otherDocumentId),
    actorUserId: String(adminId),
    status: 'Verified',
    credentialRevisionId: String(currentRevisionId),
  }), { code: 'DOCUMENT_NOT_FOUND', statusCode: 404 });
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

test('a failed credential notice stays queued and an identical decision retries it', async () => {
  const context = setup({ failNotification: true });
  const decision = {
    tutorId: String(tutorId),
    documentId: String(documentId),
    actorUserId: String(adminId),
    status: 'Verified',
  };
  await context.service.decideDocumentVerification(decision);
  const pendingKey = context.docs[0].notificationEvents[0].deduplicationKey;
  assert.equal(context.docs[0].notificationEvents[0].deliveredAt, undefined);

  // Let the already-created event be retried without creating a replacement key.
  context.setNotificationFailure(false);
  await context.service.decideDocumentVerification(decision);
  assert.equal(context.notifications.length, 1);
  assert.equal(context.notifications[0].deduplicationKey, pendingKey);
  assert.ok(context.docs[0].notificationEvents[0].deliveredAt instanceof Date);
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
